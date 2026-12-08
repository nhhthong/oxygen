import {DEFAULT_TASK_STATUSES, type Task} from '@oxygen-pm/shared';
import {setupServer} from 'msw/node';
import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {db, type MockProject} from '../db';
import {dashboardHandlers, summarizeDashboard} from './dashboard';
import {summarize} from './projects';

const now = new Date('2026-12-04T12:00:00.000Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const status = (id: string) => DEFAULT_TASK_STATUSES.find((s) => s.id === id)!;
const task = (statusId: string, over: Partial<Task> = {}): Task => ({...db.tasks[0]!, status: status(statusId), dueDate: null, ...over});
const project = (s: MockProject['status']): MockProject => ({...db.projects[0]!, status: s});

describe('summarizeDashboard', () => {
  it('counts tasks per status category, in order, with zeros', () => {
    const summary = summarizeDashboard([task('todo'), task('in_progress'), task('in_review'), task('done')], [], '7', now);
    expect(summary.byStatus).toEqual([
      {category: 'backlog', count: 0},
      {category: 'unstarted', count: 1},
      {category: 'started', count: 2},
      {category: 'done', count: 1},
      {category: 'canceled', count: 0},
    ]);
  });

  it('counts open, overdue, done within the range and active projects', () => {
    const tasks = [
      task('todo', {dueDate: '2026-12-03'}), // open, overdue
      task('in_progress', {dueDate: '2026-12-04'}), // open, due today: not overdue
      task('done', {dueDate: '2026-11-01', updatedAt: daysAgo(3)}), // done in 7 and 30, not overdue
      task('done', {updatedAt: daysAgo(20)}), // done in 30 only
      task('canceled', {dueDate: '2026-11-01'}),
    ];
    const projects = [project('active'), project('active'), project('paused')];
    expect(summarizeDashboard(tasks, projects, '7', now).stats).toEqual({open: 2, overdue: 1, doneInRange: 1, activeProjects: 2});
    expect(summarizeDashboard(tasks, projects, '30', now).stats.doneInRange).toBe(2);
  });
});

describe('workload and project progress', () => {
  it('counts open tasks per member, most first, unassigned last', () => {
    const [a, b] = db.users;
    const tasks = [
      task('todo', {assigneeId: b!.id}),
      task('todo', {assigneeId: null}),
      task('in_progress', {assigneeId: b!.id}),
      task('todo', {assigneeId: a!.id}),
      task('done', {assigneeId: a!.id}),
      task('todo', {assigneeId: null}),
      task('todo', {assigneeId: null}),
    ];
    const {workload} = summarizeDashboard(tasks, [], '7', now);
    expect(workload).toEqual([
      {userId: b!.id, name: b!.name, open: 2},
      {userId: a!.id, name: a!.name, open: 1},
      {userId: null, name: null, open: 3},
    ]);
  });

  it('gives each project the Projects list progress, by name', () => {
    const projects = db.projects.filter((p) => p.workspaceId === db.projects[0]!.workspaceId);
    const summary = summarizeDashboard(db.tasks, projects, '7', now);
    expect(summary.projects.map((p) => p.name)).toEqual(projects.map((p) => p.name).sort((x, y) => x.localeCompare(y)));
    for (const p of summary.projects) {
      expect(p.progress).toBe(summarize(projects.find((x) => x.key === p.key)!, db.tasks).progress);
    }
  });
});

describe('recent activity', () => {
  it('keeps the range, newest first, at most 20, with task and actor names', () => {
    const summary7 = summarizeDashboard(db.tasks, [], '7', now);
    const summary90 = summarizeDashboard(db.tasks, [], '90', now);
    const since7 = daysAgo(7);
    expect(summary7.activity.every((a) => a.createdAt >= since7 && a.createdAt <= now.toISOString())).toBe(true);
    expect(summary90.activity).toHaveLength(20);
    const times = summary90.activity.map((a) => a.createdAt);
    expect(times).toEqual(times.toSorted().reverse());
    const first = summary90.activity[0]!;
    const source = db.activity.find((a) => a.id === first.id)!;
    expect(first.taskKey).toBe(db.tasks.find((t) => t.id === source.taskId)!.key);
    expect(first.actorName).toBe(db.users.find((u) => u.id === source.actorId)!.name);
  });
});

describe('dashboardHandlers access (T-56)', () => {
  const server = setupServer(...dashboardHandlers);
  beforeAll(() => server.listen({onUnhandledFrame: 'error'}));
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => server.close());

  it('rejects non-members with 404 workspace_not_found and allows Guests to read', async () => {
    db.memberships.push({userId: 'u_guest_d', workspaceId: 'w_acme', role: 'guest'});
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');
      session.mockReturnValue('u_outsider_d');
      const outsiderRes = await fetch('http://localhost/api/workspaces/acme/dashboard?range=7');
      expect(outsiderRes.status).toBe(404);
      expect(await outsiderRes.json()).toEqual({code: 'workspace_not_found'});

      session.mockReturnValue('u_guest_d');
      expect((await fetch('http://localhost/api/workspaces/acme/dashboard?range=7')).status).toBe(200);
    } finally {
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_d');
    }
  });
});
