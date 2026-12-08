import {DEFAULT_TASK_STATUSES, ProjectStatusListResponse, ProjectSummary, TaskStatus, type Task} from '@oxygen-pm/shared';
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

  it('deletes projects and cascades members, tasks, comments, activity, and attachments for Owners/Admins (T-58)', async () => {
    db.memberships.push({userId: 'u_guest_del', workspaceId: 'w_acme', role: 'guest'});
    const created = createProject('w_acme', {name: 'Disposable', key: 'DSP', description: ''}, 'u_ada');
    if ('code' in created) throw new Error(created.code);
    const taskId = 't_dsp_1';
    db.tasks.push({
      ...db.tasks[0]!,
      id: taskId,
      key: 'DSP-1',
      projectId: created.id,
      title: 'To remove',
    });
    db.comments.push({id: 'c_dsp_1', taskId, authorId: 'u_ada', body: 'hi', createdAt: new Date().toISOString()});
    db.activity.push({id: 'a_dsp_1', taskId, actorId: 'u_ada', type: 'created', viaAgent: false, createdAt: new Date().toISOString()});
    db.attachments.push({
      id: 'att_dsp_1',
      taskId,
      filename: 'f.txt',
      contentType: 'text/plain',
      sizeBytes: 3,
      uploaderId: 'u_ada',
      createdAt: new Date().toISOString(),
    });
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');

      for (const userId of ['u_p2', 'u_guest_del']) {
        session.mockReturnValue(userId);
        const res = await fetch('http://localhost/api/workspaces/acme/projects/DSP', {method: 'DELETE'});
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }

      session.mockReturnValue('u_outsider_del');
      const outsiderRes = await fetch('http://localhost/api/workspaces/acme/projects/DSP', {method: 'DELETE'});
      expect(outsiderRes.status).toBe(404);
      expect(await outsiderRes.json()).toEqual({code: 'workspace_not_found'});

      session.mockReturnValue('u_ada');
      const missingRes = await fetch('http://localhost/api/workspaces/acme/projects/NOPE', {method: 'DELETE'});
      expect(missingRes.status).toBe(404);
      expect(await missingRes.json()).toEqual({code: 'project_not_found'});

      const nullRes = await fetch('http://localhost/api/workspaces/acme/projects/DSP%00', {method: 'DELETE'});
      expect(nullRes.status).toBe(404);
      expect(await nullRes.json()).toEqual({code: 'project_not_found'});

      const okRes = await fetch('http://localhost/api/workspaces/acme/projects/DSP', {method: 'DELETE'});
      expect(okRes.status).toBe(204);
      expect(db.projects.some((p) => p.id === created.id)).toBe(false);
      expect(db.projectMembers.some((m) => m.projectId === created.id)).toBe(false);
      expect(db.tasks.some((t) => t.projectId === created.id)).toBe(false);
      expect(db.comments.some((c) => c.taskId === taskId)).toBe(false);
      expect(db.activity.some((a) => a.taskId === taskId)).toBe(false);
      expect(db.attachments.some((a) => a.taskId === taskId)).toBe(false);
    } finally {
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_del');
      db.projects = db.projects.filter((p) => p.id !== created.id);
      db.projectMembers = db.projectMembers.filter((m) => m.projectId !== created.id);
      db.tasks = db.tasks.filter((t) => t.id !== taskId);
      db.comments = db.comments.filter((c) => c.taskId !== taskId);
      db.activity = db.activity.filter((a) => a.taskId !== taskId);
      db.attachments = db.attachments.filter((a) => a.taskId !== taskId);
    }
  });

  it('creates, updates (syncing embedded task.status), and reorders project statuses with role checks (T-59)', async () => {
    const origStatuses = project.statuses.map((s) => ({...s}));
    const origTaskStatuses = db.tasks.filter((t) => t.projectId === project.id).map((t) => [t.id, {...t.status}] as const);
    db.memberships.push({userId: 'u_guest_st', workspaceId: 'w_acme', role: 'guest'});
    const base = 'http://localhost/api/workspaces/acme/projects/OXY/statuses';
    const json = (method: string, url: string, body: unknown) =>
      fetch(url, {method, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');
      for (const userId of ['u_p2', 'u_guest_st']) {
        session.mockReturnValue(userId);
        expect((await json('POST', base, {name: 'QA', category: 'started'})).status).toBe(403);
        expect((await json('PATCH', `${base}/todo`, {name: 'Next'})).status).toBe(403);
        expect((await json('PUT', `${base}/reorder`, {statusIds: project.statuses.map((s) => s.id)})).status).toBe(403);
      }
      session.mockReturnValue('u_outsider_st');
      expect((await json('POST', base, {name: 'QA', category: 'started'})).status).toBe(404);

      session.mockReturnValue('u_ada');
      const c1 = await json('POST', base, {name: 'QA Review', category: 'started'});
      expect(c1.status).toBe(201);
      expect(TaskStatus.parse(await c1.json())).toEqual({id: 'qa-review', name: 'QA Review', category: 'started'});
      const c2 = await json('POST', base, {name: 'QA Review', category: 'started'});
      expect(TaskStatus.parse(await c2.json()).id).toBe('qa-review-2');

      // Update status and verify embedded task.status on existing project tasks updates too
      const upd = await json('PATCH', `${base}/todo`, {name: 'Ready', category: 'started'});
      expect(upd.status).toBe(200);
      expect(TaskStatus.parse(await upd.json())).toEqual({id: 'todo', name: 'Ready', category: 'started'});
      const todoTasks = db.tasks.filter((t) => t.projectId === project.id && t.status.id === 'todo');
      expect(todoTasks.length).toBeGreaterThan(0);
      expect(todoTasks.every((t) => t.status.name === 'Ready' && t.status.category === 'started')).toBe(true);

      // Reorder: reject bad permutation and null byte, accept valid permutation
      const ids = project.statuses.map((s) => s.id);
      expect((await json('PUT', `${base}/reorder`, {statusIds: [ids[0], ids[0]]})).status).toBe(400);
      expect((await json('POST', base, {name: 'Bad\0', category: 'done'})).status).toBe(400);
      expect((await json('PATCH', `${base}/nope`, {name: 'X'})).status).toBe(404);

      const reversed = [...ids].reverse();
      const reord = await json('PUT', `${base}/reorder`, {statusIds: reversed});
      expect(reord.status).toBe(200);
      expect(ProjectStatusListResponse.parse(await reord.json()).statuses.map((s) => s.id)).toEqual(reversed);
      expect(project.statuses.map((s) => s.id)).toEqual(reversed);
    } finally {
      project.statuses = origStatuses;
      const byId = new Map(origTaskStatuses);
      for (const t of db.tasks) {
        const prev = byId.get(t.id);
        if (prev) t.status = prev;
      }
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_st');
    }
  });

  it('deletes project statuses, reassigns tasks, and enforces last_status and status_in_use (T-60)', async () => {
    const origStatuses = project.statuses.map((s) => ({...s}));
    const origTaskStatuses = db.tasks.filter((t) => t.projectId === project.id).map((t) => [t.id, {...t.status}] as const);
    db.memberships.push({userId: 'u_guest_dst', workspaceId: 'w_acme', role: 'guest'});
    const base = 'http://localhost/api/workspaces/acme/projects/OXY/statuses';
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');
      for (const userId of ['u_p2', 'u_guest_dst']) {
        session.mockReturnValue(userId);
        const res = await fetch(`${base}/canceled`, {method: 'DELETE'});
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }
      session.mockReturnValue('u_outsider_dst');
      expect((await fetch(`${base}/canceled`, {method: 'DELETE'})).status).toBe(404);

      session.mockReturnValue('u_ada');
      expect((await fetch(`${base}/nope`, {method: 'DELETE'})).status).toBe(404);
      expect((await fetch(`${base}/canceled%00`, {method: 'DELETE'})).status).toBe(404);

      // Delete unused status directly
      const created = await fetch(base, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({name: 'Unused', category: 'backlog'}),
      });
      expect(created.status).toBe(201);
      const unused = await fetch(`${base}/unused`, {method: 'DELETE'});
      expect(unused.status).toBe(200);
      expect(ProjectStatusListResponse.parse(await unused.json()).statuses.map((s) => s.id)).not.toContain('unused');

      // Status with tasks -> 409 status_in_use without replacement, 400 on self/unknown replacement
      const todoTasks = db.tasks.filter((t) => t.projectId === project.id && t.status.id === 'todo');
      expect(todoTasks.length).toBeGreaterThan(0);
      const inUse = await fetch(`${base}/todo`, {method: 'DELETE'});
      expect(inUse.status).toBe(409);
      expect(await inUse.json()).toEqual({code: 'status_in_use'});

      const selfRep = await fetch(`${base}/todo?replacementStatusId=todo`, {method: 'DELETE'});
      expect(selfRep.status).toBe(400);
      expect(await selfRep.json()).toEqual({code: 'invalid_status'});

      const badRep = await fetch(`${base}/todo?replacementStatusId=nope`, {method: 'DELETE'});
      expect(badRep.status).toBe(400);
      expect(await badRep.json()).toEqual({code: 'invalid_status'});

      // Valid replacement moves tasks and deletes status
      const reassigned = await fetch(`${base}/todo?replacementStatusId=in_progress`, {method: 'DELETE'});
      expect(reassigned.status).toBe(200);
      expect(ProjectStatusListResponse.parse(await reassigned.json()).statuses.map((s) => s.id)).not.toContain('todo');
      expect(todoTasks.every((t) => t.status.id === 'in_progress')).toBe(true);

      // Delete down to last status -> 409 last_status
      while (project.statuses.length > 1) {
        const drop = project.statuses[0]!;
        const keep = project.statuses[1]!;
        const res = await fetch(`${base}/${drop.id}?replacementStatusId=${keep.id}`, {method: 'DELETE'});
        expect(res.status).toBe(200);
      }
      const last = await fetch(`${base}/${project.statuses[0]!.id}`, {method: 'DELETE'});
      expect(last.status).toBe(409);
      expect(await last.json()).toEqual({code: 'last_status'});
    } finally {
      project.statuses = origStatuses;
      const byId = new Map(origTaskStatuses);
      for (const t of db.tasks) {
        const prev = byId.get(t.id);
        if (prev) t.status = prev;
      }
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_dst');
    }
  });

  it('T-72 mirrors private projects, ProjectMember CRUD, and D-13 404 isolation across projects and tasks', async () => {
    const {taskHandlers} = await import('./tasks');
    const {workspaceHandlers} = await import('./workspaces');
    const {ProjectMemberList, TaskDetail, TaskList} = await import('@oxygen-pm/shared');
    server.use(...taskHandlers, ...workspaceHandlers);

    const adminId = 'u_priv_admin';
    const memberId = 'u_priv_member';
    const guestId = 'u_priv_guest';
    db.users.push(
      {id: adminId, name: 'Priv Admin', email: 'priv-admin@oxygen.dev', password: 'password123'},
      {id: memberId, name: 'Priv Member', email: 'priv-member@oxygen.dev', password: 'password123'},
      {id: guestId, name: 'Priv Guest', email: 'priv-guest@oxygen.dev', password: 'password123'},
    );
    db.memberships.push(
      {userId: adminId, workspaceId: 'w_acme', role: 'admin'},
      {userId: memberId, workspaceId: 'w_acme', role: 'member'},
      {userId: guestId, workspaceId: 'w_acme', role: 'guest'},
    );

    const session = vi.spyOn(db, 'sessionUserId', 'get');
    try {
      // Owner (u_ada) creates a private project -> auto-added to ProjectMember
      session.mockReturnValue('u_ada');
      const createRes = await fetch('http://localhost/api/workspaces/acme/projects', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({name: 'Secret Ops', key: 'SEC', visibility: 'private'}),
      });
      expect(createRes.status).toBe(201);
      const priv = ProjectSummary.parse(await createRes.json());
      expect(priv.visibility).toBe('private');
      expect(priv.memberIds).toEqual(['u_ada']);

      // Owner creates a task in SEC and links SEC-1 blocks OXY-1
      const privTaskRes = await fetch('http://localhost/api/workspaces/acme/tasks', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({projectId: priv.id, title: 'Secret Task'}),
      });
      expect(privTaskRes.status).toBe(201);
      const privTask = await privTaskRes.json();

      const pubTask = db.tasks.find((t) => t.key.startsWith('OXY-'))!;
      await fetch(`http://localhost/api/workspaces/acme/tasks/${privTask.key}/dependencies`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({targetKey: pubTask.key, type: 'blocks'}),
      });

      // Non-member Admin, Member, Guest -> 404 on SEC project, members, tasks, and no leak in lists/home/deps
      for (const uid of [adminId, memberId, guestId]) {
        session.mockReturnValue(uid);
        const listRes = await fetch('http://localhost/api/workspaces/acme/projects');
        expect((await listRes.json()).projects.map((p: {key: string}) => p.key)).not.toContain('SEC');

        const homeRes = await fetch('http://localhost/api/workspaces/acme');
        expect((await homeRes.json()).projects.map((p: {key: string}) => p.key)).not.toContain('SEC');

        expect((await fetch('http://localhost/api/workspaces/acme/projects/SEC')).status).toBe(404);
        expect((await fetch('http://localhost/api/workspaces/acme/projects/SEC/members')).status).toBe(404);
        expect((await fetch(`http://localhost/api/workspaces/acme/tasks/${privTask.key}`)).status).toBe(404);

        const tList = TaskList.parse(await (await fetch('http://localhost/api/workspaces/acme/tasks')).json());
        expect(tList.tasks.map((t) => t.key)).not.toContain(privTask.key);
        expect(tList.tasks.find((t) => t.id === pubTask.id)!.blockedByCount).toBe(0);

        const pubDetail = TaskDetail.parse(
          await (await fetch(`http://localhost/api/workspaces/acme/tasks/${pubTask.key}`)).json(),
        );
        expect(pubDetail.dependencies.blockedBy).toHaveLength(0);
      }

      // Non-member Admin cannot add members or patch SEC -> 404 project_not_found (D-13)
      session.mockReturnValue(adminId);
      const nonMemberAdminAdd = await fetch('http://localhost/api/workspaces/acme/projects/SEC/members', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({userId: adminId}),
      });
      expect(nonMemberAdminAdd.status).toBe(404);
      expect(await nonMemberAdminAdd.json()).toEqual({code: 'project_not_found'});

      // Owner adds Admin; rejects non-workspace user with 400 invalid_member
      session.mockReturnValue('u_ada');
      const badAdd = await fetch('http://localhost/api/workspaces/acme/projects/SEC/members', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({userId: 'u_not_in_ws'}),
      });
      expect(badAdd.status).toBe(400);
      expect(await badAdd.json()).toEqual({code: 'invalid_member'});

      const addAdmin = await fetch('http://localhost/api/workspaces/acme/projects/SEC/members', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({userId: adminId}),
      });
      expect(addAdmin.status).toBe(201);
      expect(ProjectMemberList.parse(await addAdmin.json()).members.map((m) => m.userId)).toContain(adminId);

      // Project-member Admin can now list/add/remove members and read SEC task
      session.mockReturnValue(adminId);
      expect((await fetch('http://localhost/api/workspaces/acme/projects/SEC')).status).toBe(200);
      expect((await fetch(`http://localhost/api/workspaces/acme/tasks/${privTask.key}`)).status).toBe(200);
      const addMember = await fetch('http://localhost/api/workspaces/acme/projects/SEC/members', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({userId: memberId}),
      });
      expect(addMember.status).toBe(201);

      // Member can GET members, gets 403 on POST/DELETE members
      session.mockReturnValue(memberId);
      expect((await fetch('http://localhost/api/workspaces/acme/projects/SEC/members')).status).toBe(200);
      expect(
        (
          await fetch('http://localhost/api/workspaces/acme/projects/SEC/members', {
            method: 'POST',
            headers: {'content-type': 'application/json'},
            body: JSON.stringify({userId: guestId}),
          })
        ).status,
      ).toBe(403);

      // Admin removes Member -> 204, Member loses access immediately (404)
      session.mockReturnValue(adminId);
      expect(
        (await fetch(`http://localhost/api/workspaces/acme/projects/SEC/members/${memberId}`, {method: 'DELETE'})).status,
      ).toBe(204);
      session.mockReturnValue(memberId);
      expect((await fetch('http://localhost/api/workspaces/acme/projects/SEC')).status).toBe(404);
    } finally {
      const sec = db.projects.find((p) => p.key === 'SEC');
      if (sec) {
        const secTaskIds = new Set(db.tasks.filter((t) => t.projectId === sec.id).map((t) => t.id));
        db.dependencies = db.dependencies.filter((d) => !secTaskIds.has(d.sourceTaskId) && !secTaskIds.has(d.targetTaskId));
        db.tasks = db.tasks.filter((t) => t.projectId !== sec.id);
        db.projectMembers = db.projectMembers.filter((m) => m.projectId !== sec.id);
        db.projects = db.projects.filter((p) => p.id !== sec.id);
      }
      db.memberships = db.memberships.filter((m) => ![adminId, memberId, guestId].includes(m.userId));
      db.users = db.users.filter((u) => ![adminId, memberId, guestId].includes(u.id));
    }
  });
});
