import {DEFAULT_TASK_STATUSES, ProjectSummary, type Task} from '@oxygen-pm/shared';
import {setupServer} from 'msw/node';
import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {db} from '../db';
import {createProject, projectHandlers, summarize} from './projects';

const status = (id: string) => DEFAULT_TASK_STATUSES.find((s) => s.id === id)!;
const project = db.projects.find((p) => p.key === 'OXY')!;
const task = (id: string, statusId: string): Task => ({
  ...db.tasks[0]!,
  id,
  projectId: project.id,
  status: status(statusId),
});

describe('summarize', () => {
  it('counts done against all but canceled tasks, and open tasks', () => {
    const tasks = [task('a', 'done'), task('b', 'todo'), task('c', 'in_review'), task('d', 'canceled')];
    const summary = summarize(project, tasks);
    expect(summary.progress).toBe(33);
    expect(summary.openTasks).toBe(2);
    expect(ProjectSummary.parse(summary)).toEqual(summary);
  });

  it('is 0 % for a project without counted tasks', () => {
    expect(summarize(project, [task('d', 'canceled')]).progress).toBe(0);
  });

  it('lists members from the project-member table', () => {
    const summary = summarize(project, []);
    expect(summary.memberIds).toEqual(db.projectMembers.filter((m) => m.projectId === project.id).map((m) => m.userId));
    expect(summary.memberIds).toContain(summary.leadId);
  });
});

describe('createProject', () => {
  const workspace = db.workspaces.find((w) => w.slug === 'acme')!;

  it('answers 409 for a key the workspace already uses', () => {
    expect(createProject(workspace.id, {name: 'Again', key: 'OXY', description: ''}, 'u_p1')).toEqual({
      code: 'project_key_taken',
      status: 409,
    });
  });

  it('creates an active project with default statuses, the creator as lead and member, and an unused colour', () => {
    const used = db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.color);
    const result = createProject(workspace.id, {name: 'Design', key: 'DSN', description: ''}, 'u_p1');
    if ('code' in result) throw new Error(result.code);
    expect(ProjectSummary.parse(result)).toEqual(result);
    expect(result).toMatchObject({key: 'DSN', name: 'Design', status: 'active', leadId: 'u_p1', memberIds: ['u_p1'], progress: 0});
    expect(used).not.toContain(result.color);
    expect(db.projects.find((p) => p.key === 'DSN')!.statuses).toEqual(DEFAULT_TASK_STATUSES);
  });
});

describe('projectHandlers access (T-56)', () => {
  const server = setupServer(...projectHandlers);
  beforeAll(() => server.listen({onUnhandledFrame: 'error'}));
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => server.close());

  it('rejects non-members with 404 workspace_not_found and restricts Guests to reads', async () => {
    db.memberships.push({userId: 'u_guest_p', workspaceId: 'w_acme', role: 'guest'});
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');
      session.mockReturnValue('u_outsider_p');
      for (const res of [
        await fetch('http://localhost/api/workspaces/acme/projects'),
        await fetch('http://localhost/api/workspaces/acme/projects/OXY'),
        await fetch('http://localhost/api/workspaces/acme/projects', {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          body: JSON.stringify({name: 'Nope', key: 'NOP', description: ''}),
        }),
      ]) {
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({code: 'workspace_not_found'});
      }

      session.mockReturnValue('u_guest_p');
      const createRes = await fetch('http://localhost/api/workspaces/acme/projects', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({name: 'Guest', key: 'GST', description: ''}),
      });
      expect(createRes.status).toBe(403);
      expect(await createRes.json()).toEqual({code: 'forbidden'});
      expect((await fetch('http://localhost/api/workspaces/acme/projects')).status).toBe(200);
      expect((await fetch('http://localhost/api/workspaces/acme/projects/OXY')).status).toBe(200);
    } finally {
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_p');
    }
  });

  it('updates and archives projects for Owners/Admins, validates leadId, and blocks Members/Guests (T-57)', async () => {
    const snapshot = {...project};
    db.memberships.push({userId: 'u_guest_edit', workspaceId: 'w_acme', role: 'guest'});
    const patch = (key: string, body: Record<string, unknown>) =>
      fetch(`http://localhost/api/workspaces/acme/projects/${key}`, {
        method: 'PATCH',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify(body),
      });
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');

      // Member & Guest -> 403 forbidden
      for (const userId of ['u_p2', 'u_guest_edit']) {
        session.mockReturnValue(userId);
        const res = await patch('OXY', {name: 'Blocked'});
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }

      // Outsider -> 404 workspace_not_found
      session.mockReturnValue('u_outsider_edit');
      const outsiderRes = await patch('OXY', {name: 'Nope'});
      expect(outsiderRes.status).toBe(404);
      expect(await outsiderRes.json()).toEqual({code: 'workspace_not_found'});

      // Owner updates fields and ignores immutable key
      session.mockReturnValue('u_ada');
      const okRes = await patch('OXY', {
        key: 'NEWKEY',
        name: 'Oxygen Platform',
        description: 'Core web app',
        status: 'archived',
        color: 'teal',
        leadId: 'u_p1',
        startDate: '2026-02-01',
        endDate: '2026-08-01',
      });
      expect(okRes.status).toBe(200);
      expect(ProjectSummary.parse(await okRes.json())).toMatchObject({
        key: 'OXY',
        name: 'Oxygen Platform',
        description: 'Core web app',
        status: 'archived',
        color: 'teal',
        leadId: 'u_p1',
        startDate: '2026-02-01',
        endDate: '2026-08-01',
      });

      // Invalid leadId -> 400 invalid_lead; unknown project -> 404 project_not_found
      const badLead = await patch('OXY', {leadId: 'u_outsider_edit'});
      expect(badLead.status).toBe(400);
      expect(await badLead.json()).toEqual({code: 'invalid_lead'});

      const missing = await patch('NOPE', {name: 'Missing'});
      expect(missing.status).toBe(404);
      expect(await missing.json()).toEqual({code: 'project_not_found'});
    } finally {
      Object.assign(project, snapshot);
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_edit');
    }
  });
});
