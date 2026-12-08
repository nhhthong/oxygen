import {CompleteCycleResponse, Cycle, CycleAnalytics, CycleList, Task, TaskList} from '@oxygen-pm/shared';
import {setupServer} from 'msw/node';
import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {db} from '../db';
import {cycleHandlers} from './cycles';
import {taskHandlers} from './tasks';

const server = setupServer(...cycleHandlers, ...taskHandlers);

describe('MSW cycle handlers', () => {
  const initialCycles = db.cycles.map((c) => ({...c}));
  const initialTasks = db.tasks.map((t) => ({...t}));

  beforeAll(() => server.listen());
  afterAll(() => server.close());

  beforeEach(() => {
    db.cycles.splice(0, db.cycles.length, ...initialCycles.map((c) => ({...c})));
    db.tasks.splice(0, db.tasks.length, ...initialTasks.map((t) => ({...t})));
    vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue('u_ada');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    db.cycles.splice(0, db.cycles.length, ...initialCycles.map((c) => ({...c})));
    db.tasks.splice(0, db.tasks.length, ...initialTasks.map((t) => ({...t})));
  });

  it('seeds Sprint 1 (completed) and Sprint 2 (active) on OXY with task counts', async () => {
    const res = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles');
    expect(res.status).toBe(200);
    const list = CycleList.parse(await res.json());
    expect(list.cycles.map((c) => c.name)).toEqual(['Sprint 2', 'Sprint 1']);
    const sprint2 = list.cycles.find((c) => c.name === 'Sprint 2')!;
    expect(sprint2.status).toBe('active');
    expect(sprint2.taskCount).toBeGreaterThan(0);
  });

  it('creates, updates, assigns tasks, completes with rollover, and deletes cycles', async () => {
    // Create Sprint 3
    const createRes = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        name: 'Sprint 3',
        description: 'Next sprint',
        startDate: '2026-07-01T00:00:00.000Z',
        endDate: '2026-07-14T00:00:00.000Z',
      }),
    });
    expect(createRes.status).toBe(201);
    const sprint3 = Cycle.parse(await createRes.json());
    expect(sprint3.status).toBe('upcoming');

    // Update Sprint 3 name
    const patchRes = await fetch(`http://localhost/api/workspaces/acme/projects/OXY/cycles/${sprint3.id}`, {
      method: 'PATCH',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name: 'Sprint 3 Renamed'}),
    });
    expect(patchRes.status).toBe(200);
    expect(Cycle.parse(await patchRes.json()).name).toBe('Sprint 3 Renamed');

    // Reject cross-project cycle assignment on task creation
    const badTaskRes = await fetch('http://localhost/api/workspaces/acme/tasks', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({projectId: 'p_mob', title: 'Wrong cycle', cycleId: sprint3.id}),
    });
    expect(badTaskRes.status).toBe(400);
    expect(await badTaskRes.json()).toEqual({code: 'invalid_cycle'});

    // Complete Sprint 2 and roll over incomplete tasks to Sprint 3
    const completeRes = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles/cyc_oxy_2/complete', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({rolloverCycleId: sprint3.id}),
    });
    expect(completeRes.status).toBe(200);
    const completed = CompleteCycleResponse.parse(await completeRes.json());
    expect(completed.cycle.status).toBe('completed');
    expect(completed.rolledOverCount).toBeGreaterThan(0);

    // Filter tasks by ?cycle=<sprint3.id>
    const filteredRes = await fetch(`http://localhost/api/workspaces/acme/tasks?project=OXY&cycle=${sprint3.id}`);
    expect(filteredRes.status).toBe(200);
    const filtered = TaskList.parse(await filteredRes.json());
    expect(filtered.tasks.length).toBe(completed.rolledOverCount);
    const movedTask = Task.parse(filtered.tasks[0]!);
    expect(movedTask.cycleId).toBe(sprint3.id);

    // Delete Sprint 3 detaches tasks
    const delRes = await fetch(`http://localhost/api/workspaces/acme/projects/OXY/cycles/${sprint3.id}`, {
      method: 'DELETE',
    });
    expect(delRes.status).toBe(204);
    expect(db.tasks.find((t) => t.id === movedTask.id)?.cycleId).toBeNull();
  });

  it('computes cycle analytics (progress, burndown, velocity) and enforces 404s', async () => {
    const res = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles/cyc_oxy_2/analytics');
    expect(res.status).toBe(200);
    const analytics = CycleAnalytics.parse(await res.json());
    expect(analytics.cycleId).toBe('cyc_oxy_2');
    expect(analytics.totalTasks).toBeGreaterThan(0);
    expect(analytics.burndown.length).toBeGreaterThan(0);
    expect(analytics.burndown[0]!.ideal).toBe(analytics.totalTasks);
    expect(analytics.burndown.at(-1)!.ideal).toBe(0);
    expect(analytics.velocity.map((v) => v.name)).toEqual(['Sprint 1', 'Sprint 2']);

    // Missing and NUL-byte cycleId -> 404
    const missing = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles/nonexistent/analytics');
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({code: 'cycle_not_found'});

    const nul = await fetch(
      `http://localhost/api/workspaces/acme/projects/OXY/cycles/${encodeURIComponent('bad\0id')}/analytics`,
    );
    expect(nul.status).toBe(404);
    expect(await nul.json()).toEqual({code: 'cycle_not_found'});

    // D-13: private project returns 404 for non-member
    const oxyProject = db.projects.find((p) => p.key === 'OXY')!;
    const prevVisibility = oxyProject.visibility;
    const prevProjectMembers = [...db.projectMembers];
    try {
      oxyProject.visibility = 'private';
      db.projectMembers.splice(
        0,
        db.projectMembers.length,
        ...db.projectMembers.filter((m) => m.projectId !== oxyProject.id),
      );
      const memberUser = db.memberships.find((m) => m.workspaceId === oxyProject.workspaceId && m.role === 'member');
      expect(memberUser).toBeDefined();
      vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue(memberUser!.userId);
      const privRes = await fetch('http://localhost/api/workspaces/acme/projects/OXY/cycles/cyc_oxy_2/analytics');
      expect(privRes.status).toBe(404);
      expect(await privRes.json()).toEqual({code: 'project_not_found'});
    } finally {
      oxyProject.visibility = prevVisibility;
      db.projectMembers.splice(0, db.projectMembers.length, ...prevProjectMembers);
    }
  });
});
