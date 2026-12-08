import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {setupServer} from 'msw/node';
import {canDeleteAttachment, canDeleteTask, canManageComment, UpdateCommentRequest} from '@oxygen-pm/shared';
import {db} from '../db';
import {bulkUpdate, createTask, deleteTask, taskHandlers} from './tasks';

const workspace = db.workspaces.find((w) => w.slug === 'acme')!;
const [a, b] = db.tasks.filter((t) => t.status.id !== 'done' && t.assigneeId !== 'u_p1');
const now = new Date('2026-12-03T12:00:00.000Z');

describe('bulkUpdate', () => {
  it('sets the status of each task from its own project and logs one activity each', () => {
    const before = db.activity.length;
    const result = bulkUpdate(workspace.id, {taskIds: [a!.id, b!.id], statusId: 'done'}, 'u_ada', now);
    if (!('tasks' in result)) throw new Error(result.code);
    expect(result.tasks.map((t) => t.status.id)).toEqual(['done', 'done']);
    expect(result.tasks.every((t) => t.updatedAt === now.toISOString())).toBe(true);
    const logged = db.activity.slice(before);
    expect(logged.map((e) => [e.taskId, e.type, e.actorId, e.viaAgent])).toEqual([
      [a!.id, 'status_changed', 'u_ada', false],
      [b!.id, 'status_changed', 'u_ada', false],
    ]);
  });

  it('assigns and logs nothing for a task that already has the value', () => {
    bulkUpdate(workspace.id, {taskIds: [a!.id], assigneeId: 'u_p1'}, 'u_ada', now);
    const before = db.activity.length;
    const result = bulkUpdate(workspace.id, {taskIds: [a!.id], assigneeId: 'u_p1'}, 'u_ada', now);
    expect('tasks' in result && result.tasks[0]!.assigneeId).toBe('u_p1');
    expect(db.activity.length).toBe(before);
  });

  it('rejects an unknown task, status or assignee without changing anything', () => {
    const status = a!.status;
    expect(bulkUpdate(workspace.id, {taskIds: ['nope'], statusId: 'done'}, 'u_ada', now)).toEqual({code: 'task_not_found', status: 404});
    expect(bulkUpdate(workspace.id, {taskIds: [a!.id], statusId: 'nope'}, 'u_ada', now)).toEqual({code: 'invalid_status', status: 400});
    expect(bulkUpdate(workspace.id, {taskIds: [a!.id], assigneeId: 'u_nobody'}, 'u_ada', now)).toEqual({
      code: 'invalid_assignee',
      status: 400,
    });
    expect(a!.status).toEqual(status);
  });
});

describe('createTask', () => {
  const oxy = db.projects.find((p) => p.key === 'OXY')!;

  it('gives the next key of the project, the Todo status and a created activity', () => {
    const max = Math.max(...db.tasks.filter((t) => t.projectId === oxy.id).map((t) => Number(t.key.split('-')[1])));
    const result = createTask(workspace.id, {projectId: oxy.id, title: 'Ship it', priority: 'high', assigneeId: null}, 'u_ada', now);
    if ('code' in result) throw new Error(result.code);
    expect(result).toMatchObject({key: `OXY-${max + 1}`, title: 'Ship it', priority: 'high', creatorId: 'u_ada'});
    expect(result.status.id).toBe('todo');
    expect(db.tasks).toContain(result);
    expect(db.activity.at(-1)).toMatchObject({taskId: result.id, type: 'created', actorId: 'u_ada'});
  });

  it('rejects an unknown project or a non-member assignee', () => {
    expect(createTask(workspace.id, {projectId: 'nope', title: 'x', priority: 'none', assigneeId: null}, 'u_ada', now)).toEqual({
      code: 'project_not_found',
      status: 404,
    });
    expect(createTask(workspace.id, {projectId: oxy.id, title: 'x', priority: 'none', assigneeId: 'u_x'}, 'u_ada', now)).toEqual({
      code: 'invalid_assignee',
      status: 400,
    });
  });
});

describe('deleteTask', () => {
  const oxy = db.projects.find((p) => p.key === 'OXY')!;

  it('enforces D-11 permissions, removes child rows, and never reuses deleted task numbers', () => {
    expect(canDeleteTask('owner', 'u_ada', 'u_p1')).toBe(true);
    expect(canDeleteTask('admin', 'u_p1', 'u_ada')).toBe(true);
    expect(canDeleteTask('member', 'u_p2', 'u_p2')).toBe(true);
    expect(canDeleteTask('member', 'u_p2', 'u_ada')).toBe(false);
    expect(canDeleteTask('guest', 'u_g', 'u_g')).toBe(false);

    const created = createTask(workspace.id, {projectId: oxy.id, title: 'Temp', priority: 'none', assigneeId: null}, 'u_p2', now);
    if ('code' in created) throw new Error(created.code);
    const createdNum = Number(created.key.split('-')[1]);

    db.comments.push({id: 'c_del', taskId: created.id, authorId: 'u_p2', body: 'hi', createdAt: now.toISOString()});
    db.attachments.push({
      id: 'f_del',
      taskId: created.id,
      filename: 'a.txt',
      contentType: 'text/plain',
      sizeBytes: 2,
      uploaderId: 'u_p2',
      createdAt: now.toISOString(),
    });

    // Non-member -> 404; another member -> 403
    expect(deleteTask(workspace.id, created.key, 'u_outside')).toEqual({code: 'workspace_not_found', status: 404});
    expect(deleteTask(workspace.id, created.key, 'u_p3')).toEqual({code: 'forbidden', status: 403});

    // Creator (member) deletes own task -> 204 (ok), cascades comments/activity/attachments
    expect(deleteTask(workspace.id, created.key, 'u_p2')).toEqual({ok: true});
    expect(db.tasks.some((t) => t.id === created.id)).toBe(false);
    expect(db.comments.some((c) => c.taskId === created.id)).toBe(false);
    expect(db.activity.some((e) => e.taskId === created.id)).toBe(false);
    expect(db.attachments.some((f) => f.taskId === created.id)).toBe(false);

    // Next created task does not reuse the deleted number
    const next = createTask(workspace.id, {projectId: oxy.id, title: 'After', priority: 'none', assigneeId: null}, 'u_ada', now);
    if ('code' in next) throw new Error(next.code);
    expect(Number(next.key.split('-')[1])).toBe(createdNum + 1);

    // Cleanup test task
    expect(deleteTask(workspace.id, next.key, 'u_ada')).toEqual({ok: true});
  });
});

describe('taskHandlers access (T-56)', () => {
  const server = setupServer(...taskHandlers);
  beforeAll(() => server.listen({onUnhandledFrame: 'error'}));
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => server.close());

  it('rejects non-members with 404 workspace_not_found and restricts Guests to reads', async () => {
    const oxy = db.projects.find((p) => p.key === 'OXY')!;
    const target = db.tasks.find((t) => t.projectId === oxy.id)!;
    const postJson = (url: string, body: unknown, method = 'POST') =>
      fetch(url, {method, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});
    const writeCalls = () => [
      postJson('http://localhost/api/workspaces/acme/tasks', {projectId: oxy.id, title: 'No', priority: 'none', assigneeId: null}),
      postJson('http://localhost/api/workspaces/acme/tasks', {taskIds: [target.id], statusId: 'done'}, 'PATCH'),
      postJson(`http://localhost/api/workspaces/acme/tasks/${target.key}`, {title: 'No'}, 'PATCH'),
      postJson(`http://localhost/api/workspaces/acme/tasks/${target.key}/comments`, {body: 'No'}),
      postJson(`http://localhost/api/workspaces/acme/tasks/${target.key}/attachments/presign`, {filename: 'a.txt', contentType: 'text/plain', sizeBytes: 1}),
      postJson(`http://localhost/api/workspaces/acme/tasks/${target.key}/attachments`, {objectKey: 'mock/1', filename: 'a.txt', contentType: 'text/plain', sizeBytes: 1}),
      fetch(`http://localhost/api/workspaces/acme/tasks/${target.key}`, {method: 'DELETE'}),
    ];

    db.memberships.push({userId: 'u_guest_t', workspaceId: 'w_acme', role: 'guest'});
    try {
      const session = vi.spyOn(db, 'sessionUserId', 'get');
      session.mockReturnValue('u_outsider_t');
      for (const res of await Promise.all([
        fetch('http://localhost/api/workspaces/acme/tasks'),
        fetch(`http://localhost/api/workspaces/acme/tasks/${target.key}`),
        ...writeCalls(),
      ])) {
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({code: 'workspace_not_found'});
      }

      session.mockReturnValue('u_guest_t');
      for (const res of await Promise.all(writeCalls())) {
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }
      expect((await fetch('http://localhost/api/workspaces/acme/tasks')).status).toBe(200);
      expect((await fetch(`http://localhost/api/workspaces/acme/tasks/${target.key}`)).status).toBe(200);
    } finally {
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_t');
    }
  });

  it('T-62 paginates deterministically across default and due sorts with filters and rejects invalid cursors', async () => {
    vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue('u_ada');
    const getList = async (qs: string) => {
      const res = await fetch(`http://localhost/api/workspaces/acme/tasks${qs ? `?${qs}` : ''}`);
      return {status: res.status, body: await res.json()};
    };

    // Default sort: 50 + 50 + remainder covering every task in unpaginated order
    const unpaginated = await getList('');
    expect(unpaginated.status).toBe(200);
    const total = unpaginated.body.tasks.length as number;
    expect(total).toBeGreaterThanOrEqual(120);
    expect(unpaginated.body.nextCursor).toBeUndefined();

    const seen: string[] = [];
    let cursor: string | null | undefined = undefined;
    const pageSizes: number[] = [];
    let firstPageCursor: string | null = null;
    do {
      const page = await getList(cursor ? `limit=50&cursor=${encodeURIComponent(cursor)}` : 'limit=50');
      expect(page.status).toBe(200);
      pageSizes.push(page.body.tasks.length);
      seen.push(...page.body.tasks.map((t: {id: string}) => t.id));
      cursor = page.body.nextCursor;
      if (firstPageCursor === null && typeof cursor === 'string') firstPageCursor = cursor;
    } while (cursor);
    expect(pageSizes).toEqual([50, 50, total - 100]);
    expect(new Set(seen).size).toBe(total);
    expect(seen).toEqual(unpaginated.body.tasks.map((t: {id: string}) => t.id));

    // sort=due with project + status=open filter
    const allDue = await getList('project=OXY&status=open&sort=due');
    expect(allDue.status).toBe(200);
    const dueSeen: string[] = [];
    let dueCursor: string | null | undefined = undefined;
    do {
      const page = await getList(
        dueCursor ? `project=OXY&status=open&sort=due&limit=5&cursor=${encodeURIComponent(dueCursor)}` : 'project=OXY&status=open&sort=due&limit=5',
      );
      expect(page.status).toBe(200);
      dueSeen.push(...page.body.tasks.map((t: {id: string}) => t.id));
      dueCursor = page.body.nextCursor;
    } while (dueCursor);
    expect(dueSeen).toEqual(allDue.body.tasks.map((t: {id: string}) => t.id));

    // Malformed & mismatched-sort cursors -> 400 invalid_request
    const bad = await getList('limit=10&cursor=bad!!!');
    expect(bad).toEqual({status: 400, body: {code: 'invalid_request'}});
    const mismatch = await getList(`sort=due&limit=10&cursor=${encodeURIComponent(firstPageCursor!)}`);
    expect(mismatch).toEqual({status: 400, body: {code: 'invalid_request'}});
  });

  it('T-67 enforces permissions and MSW parity for comment edit/delete and attachment delete', async () => {
    expect(canManageComment('owner', 'u_ada', 'u_p2')).toBe(true);
    expect(canManageComment('admin', 'u_p1', 'u_p2')).toBe(true);
    expect(canManageComment('member', 'u_p2', 'u_p2')).toBe(true);
    expect(canManageComment('member', 'u_p3', 'u_p2')).toBe(false);
    expect(canManageComment('guest', 'u_g', 'u_g')).toBe(false);

    expect(canDeleteAttachment('owner', 'u_ada', 'u_p2')).toBe(true);
    expect(canDeleteAttachment('admin', 'u_p1', 'u_p2')).toBe(true);
    expect(canDeleteAttachment('member', 'u_p2', 'u_p2')).toBe(true);
    expect(canDeleteAttachment('member', 'u_p3', 'u_p2')).toBe(false);
    expect(canDeleteAttachment('guest', 'u_g', 'u_g')).toBe(false);

    expect(UpdateCommentRequest.safeParse({body: '  updated  '}).data).toEqual({body: 'updated'});
    expect(UpdateCommentRequest.safeParse({body: '   '}).success).toBe(false);
    expect(UpdateCommentRequest.safeParse({body: 'x'.repeat(5001)}).success).toBe(false);

    const oxy = db.projects.find((p) => p.key === 'OXY')!;
    const [target, otherTask] = db.tasks.filter((t) => t.projectId === oxy.id);
    const session = vi.spyOn(db, 'sessionUserId', 'get');
    const jsonReq = (url: string, method: string, body?: unknown) =>
      fetch(url, {
        method,
        headers: body !== undefined ? {'content-type': 'application/json'} : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

    db.memberships.push({userId: 'u_guest_t67', workspaceId: 'w_acme', role: 'guest'});
    try {
      // Member u_p2 creates a comment and an attachment on target
      session.mockReturnValue('u_p2');
      const createdCommentRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/comments`, 'POST', {
        body: 'Initial comment',
      });
      expect(createdCommentRes.status).toBe(201);
      const comment = (await createdCommentRes.json()) as {id: string; body: string; updatedAt: string | null};
      expect(comment.updatedAt).toBeNull();

      const createdAttRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/attachments`, 'POST', {
        objectKey: 'mock/t67-a',
        filename: 't67-a.txt',
        contentType: 'text/plain',
        sizeBytes: 5,
      });
      expect(createdAttRes.status).toBe(201);
      const att = (await createdAttRes.json()) as {id: string};

      const commentUrl = `http://localhost/api/workspaces/acme/tasks/${target!.key}/comments/${comment.id}`;
      const attUrl = `http://localhost/api/workspaces/acme/tasks/${target!.key}/attachments/${att.id}`;

      // Non-member -> 404 workspace_not_found
      session.mockReturnValue('u_outsider_t67');
      for (const res of await Promise.all([
        jsonReq(commentUrl, 'PATCH', {body: 'nope'}),
        jsonReq(commentUrl, 'DELETE'),
        jsonReq(attUrl, 'DELETE'),
      ])) {
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({code: 'workspace_not_found'});
      }

      // Guest -> 403 forbidden
      session.mockReturnValue('u_guest_t67');
      for (const res of await Promise.all([
        jsonReq(commentUrl, 'PATCH', {body: 'nope'}),
        jsonReq(commentUrl, 'DELETE'),
        jsonReq(attUrl, 'DELETE'),
      ])) {
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }

      // Another member (u_p3) -> 403 forbidden
      session.mockReturnValue('u_p3');
      for (const res of await Promise.all([
        jsonReq(commentUrl, 'PATCH', {body: 'hijack'}),
        jsonReq(commentUrl, 'DELETE'),
        jsonReq(attUrl, 'DELETE'),
      ])) {
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({code: 'forbidden'});
      }

      // Invalid body -> 400 invalid_request; wrong task / missing ID -> 404
      session.mockReturnValue('u_p2');
      const invalidBody = await jsonReq(commentUrl, 'PATCH', {body: '   '});
      expect(invalidBody.status).toBe(400);
      expect(await invalidBody.json()).toEqual({code: 'invalid_request'});

      const wrongTaskComment = await jsonReq(
        `http://localhost/api/workspaces/acme/tasks/${otherTask!.key}/comments/${comment.id}`,
        'PATCH',
        {body: 'cross-task'},
      );
      expect(wrongTaskComment.status).toBe(404);
      expect(await wrongTaskComment.json()).toEqual({code: 'comment_not_found'});

      const wrongTaskAtt = await jsonReq(
        `http://localhost/api/workspaces/acme/tasks/${otherTask!.key}/attachments/${att.id}`,
        'DELETE',
      );
      expect(wrongTaskAtt.status).toBe(404);
      expect(await wrongTaskAtt.json()).toEqual({code: 'attachment_not_found'});

      // Author (member u_p2) edits own comment -> 200 with updatedAt
      const editedRes = await jsonReq(commentUrl, 'PATCH', {body: '  Edited by author  '});
      expect(editedRes.status).toBe(200);
      const edited = (await editedRes.json()) as {id: string; body: string; updatedAt: string | null};
      expect(edited.body).toBe('Edited by author');
      expect(edited.updatedAt).toBeTruthy();

      // Author (member u_p2) deletes own comment and own attachment -> 204
      expect((await jsonReq(commentUrl, 'DELETE')).status).toBe(204);
      expect(db.comments.some((c) => c.id === comment.id)).toBe(false);

      expect((await jsonReq(attUrl, 'DELETE')).status).toBe(204);
      expect(db.attachments.some((a) => a.id === att.id)).toBe(false);

      // Owner (u_ada) and Admin (u_p1) can edit/delete another member's comment & delete another member's attachment
      session.mockReturnValue('u_p2');
      const c2 = (await (
        await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/comments`, 'POST', {body: 'Member note'})
      ).json()) as {id: string};
      const a2 = (await (
        await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/attachments`, 'POST', {
          objectKey: 'mock/t67-b',
          filename: 't67-b.txt',
          contentType: 'text/plain',
          sizeBytes: 4,
        })
      ).json()) as {id: string};

      session.mockReturnValue('u_p1'); // admin
      const adminEdit = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/comments/${c2.id}`, 'PATCH', {
        body: 'Edited by admin',
      });
      expect(adminEdit.status).toBe(200);
      expect((await adminEdit.json()).body).toBe('Edited by admin');

      session.mockReturnValue('u_ada'); // owner
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/comments/${c2.id}`, 'DELETE')).status).toBe(204);
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${target!.key}/attachments/${a2.id}`, 'DELETE')).status).toBe(204);
    } finally {
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_t67');
    }
  });

  it('supports task estimates, auto-watching on create/assign/comment, and watch/unwatch toggles (T-68)', async () => {
    const oxy = db.projects.find((p) => p.key === 'OXY')!;
    const session = vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue('u_ada');
    db.memberships.push({userId: 'u_guest_t68', workspaceId: workspace.id, role: 'guest'});
    const jsonReq = (url: string, method: string, body?: unknown) =>
      fetch(url, {
        method,
        headers: body !== undefined ? {'content-type': 'application/json'} : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

    let createdKey: string | null = null;
    try {
      // Create task with estimate=8 and initial assignee u_p1
      const createRes = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        title: 'Estimate & watch test',
        priority: 'medium',
        assigneeId: 'u_p1',
        estimate: 8,
      });
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as {id: string; key: string; estimate: number | null};
      createdKey = created.key;
      expect(created.estimate).toBe(8);

      // Detail includes auto-watched creator (u_ada) and assignee (u_p1)
      const d1 = (await (await fetch(`http://localhost/api/workspaces/acme/tasks/${createdKey}`)).json()) as {
        task: {estimate: number | null};
        watcherIds: string[];
      };
      expect(d1.task.estimate).toBe(8);
      expect(new Set(d1.watcherIds)).toEqual(new Set(['u_ada', 'u_p1']));

      // Invalid estimate rejected
      expect(
        (await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}`, 'PATCH', {estimate: -2})).status,
      ).toBe(400);

      // Update estimate to null and reassign to u_p2 -> auto-watches u_p2
      const patchRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}`, 'PATCH', {
        estimate: null,
        assigneeId: 'u_p2',
      });
      expect(patchRes.status).toBe(200);
      expect((await patchRes.json()).estimate).toBeNull();

      // Comment by u_p3 -> auto-watches u_p3
      session.mockReturnValue('u_p3');
      expect(
        (await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}/comments`, 'POST', {body: 'Watching now'})).status,
      ).toBe(201);

      // Non-member -> 404, unknown task -> 404
      session.mockReturnValue('u_outsider');
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}/watch`, 'POST')).status).toBe(404);
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}/watch`, 'DELETE')).status).toBe(404);

      session.mockReturnValue('u_ada');
      expect((await jsonReq('http://localhost/api/workspaces/acme/tasks/OXY-99999/watch', 'POST')).status).toBe(404);

      // Guest can watch and unwatch
      session.mockReturnValue('u_guest_t68');
      const watchRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}/watch`, 'POST');
      expect(watchRes.status).toBe(200);
      const watched = (await watchRes.json()) as {watcherIds: string[]};
      expect(new Set(watched.watcherIds)).toEqual(new Set(['u_ada', 'u_p1', 'u_p2', 'u_p3', 'u_guest_t68']));

      const unwatchRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${createdKey}/watch`, 'DELETE');
      expect(unwatchRes.status).toBe(200);
      const unwatched = (await unwatchRes.json()) as {watcherIds: string[]};
      expect(unwatched.watcherIds).not.toContain('u_guest_t68');

      // Deleting task purges watchers
      expect(deleteTask(workspace.id, createdKey, 'u_ada')).toEqual({ok: true});
      expect(db.watchers.some((w) => w.taskId === created.id)).toBe(false);
      createdKey = null;
    } finally {
      if (createdKey) deleteTask(workspace.id, createdKey, 'u_ada');
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_t68');
    }
  });

  it('T-69: mirrors 1-level subtasks, invalid_parent, progress rollup, and SetNull on parent delete', async () => {
    const jsonReq = (url: string, method: string, body?: unknown) =>
      fetch(url, {
        method,
        ...(body !== undefined ? {headers: {'content-type': 'application/json'}, body: JSON.stringify(body)} : {}),
      });
    const session = vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue('u_ada');
    const oxy = db.projects.find((p) => p.key === 'OXY')!;
    const otherProj = db.projects.find((p) => p.workspaceId === workspace.id && p.id !== oxy.id)!;
    const keysToClean: string[] = [];

    try {
      const parentRes = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        title: 'MSW Parent',
      });
      expect(parentRes.status).toBe(201);
      const parent = (await parentRes.json()) as {id: string; key: string; parentId: string | null; subtaskCount: number; subtaskDoneCount: number};
      keysToClean.push(parent.key);
      expect(parent.parentId).toBeNull();
      expect(parent.subtaskCount).toBe(0);
      expect(parent.subtaskDoneCount).toBe(0);

      const sub1Res = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        parentId: parent.id,
        title: 'MSW Sub 1',
      });
      expect(sub1Res.status).toBe(201);
      const sub1 = (await sub1Res.json()) as {id: string; key: string; parentId: string | null};
      keysToClean.push(sub1.key);
      expect(sub1.parentId).toBe(parent.id);

      const sub2Res = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        parentId: parent.id,
        title: 'MSW Sub 2',
      });
      expect(sub2Res.status).toBe(201);
      const sub2 = (await sub2Res.json()) as {id: string; key: string; parentId: string | null};
      keysToClean.push(sub2.key);

      // Depth > 1 rejected
      const depthRes = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        parentId: sub1.id,
        title: 'Grandchild',
      });
      expect(depthRes.status).toBe(400);
      expect(await depthRes.json()).toEqual({code: 'invalid_parent'});

      // Cross-project parent rejected
      const crossRes = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: otherProj.id,
        parentId: parent.id,
        title: 'Cross-project',
      });
      expect(crossRes.status).toBe(400);
      expect(await crossRes.json()).toEqual({code: 'invalid_parent'});

      // Unknown parent rejected
      const unknownRes = await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {
        projectId: oxy.id,
        parentId: 'missing_parent',
        title: 'Orphan',
      });
      expect(unknownRes.status).toBe(400);
      expect(await unknownRes.json()).toEqual({code: 'invalid_parent'});

      // Mark sub1 done -> parent rollup becomes 1/2 in detail and list
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${sub1.key}`, 'PATCH', {statusId: 'done'})).status).toBe(200);

      const detail = (await (await fetch(`http://localhost/api/workspaces/acme/tasks/${parent.key}`)).json()) as {
        task: {subtaskCount: number; subtaskDoneCount: number};
        subtasks: Array<{id: string}>;
      };
      expect(detail.task.subtaskCount).toBe(2);
      expect(detail.task.subtaskDoneCount).toBe(1);
      expect(detail.subtasks.map((s) => s.id)).toEqual([sub1.id, sub2.id]);

      const list = (await (await fetch('http://localhost/api/workspaces/acme/tasks?project=OXY')).json()) as {
        tasks: Array<{id: string; subtaskCount?: number; subtaskDoneCount?: number}>;
      };
      const listedParent = list.tasks.find((t) => t.id === parent.id)!;
      expect(listedParent.subtaskCount).toBe(2);
      expect(listedParent.subtaskDoneCount).toBe(1);

      // Deleting parent sets child parentId to null
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${parent.key}`, 'DELETE')).status).toBe(204);
      const sub2Detail = (await (await fetch(`http://localhost/api/workspaces/acme/tasks/${sub2.key}`)).json()) as {
        task: {parentId: string | null};
      };
      expect(sub2Detail.task.parentId).toBeNull();
      session.mockRestore();
    } finally {
      for (const key of keysToClean) {
        deleteTask(workspace.id, key, 'u_ada');
      }
    }
  });

  it('T-70: mirrors acyclic task dependencies, cycle detection, blockedByCount, roles, and cascade delete', async () => {
    const jsonReq = (url: string, method: string, body?: unknown) =>
      fetch(url, {
        method,
        ...(body !== undefined ? {headers: {'content-type': 'application/json'}, body: JSON.stringify(body)} : {}),
      });
    const session = vi.spyOn(db, 'sessionUserId', 'get').mockReturnValue('u_ada');
    const oxy = db.projects.find((p) => p.key === 'OXY')!;
    db.memberships.push({userId: 'u_guest_t70', workspaceId: workspace.id, role: 'guest'});
    const keysToClean: string[] = [];

    try {
      const a = (await (await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {projectId: oxy.id, title: 'Dep A'})).json()) as {
        id: string;
        key: string;
      };
      const b = (await (await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {projectId: oxy.id, title: 'Dep B'})).json()) as {
        id: string;
        key: string;
      };
      const c = (await (await jsonReq('http://localhost/api/workspaces/acme/tasks', 'POST', {projectId: oxy.id, title: 'Dep C'})).json()) as {
        id: string;
        key: string;
      };
      keysToClean.push(a.key, b.key, c.key);

      // Self-link -> 400
      const selfRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies`, 'POST', {
        targetKey: a.key,
        type: 'blocks',
      });
      expect(selfRes.status).toBe(400);
      expect(await selfRes.json()).toEqual({code: 'invalid_request'});

      // Unknown target -> 404
      const missingRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies`, 'POST', {
        targetKey: 'OXY-99999',
        type: 'blocks',
      });
      expect(missingRes.status).toBe(404);
      expect(await missingRes.json()).toEqual({code: 'task_not_found'});

      // Guest -> 403
      session.mockReturnValue('u_guest_t70');
      const guestRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies`, 'POST', {
        targetKey: b.key,
        type: 'blocks',
      });
      expect(guestRes.status).toBe(403);
      session.mockReturnValue('u_ada');

      // A blocks B
      const addAB = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies`, 'POST', {
        targetKey: b.key,
        type: 'blocks',
      });
      expect(addAB.status).toBe(201);
      const depsA = (await addAB.json()) as {blocks: Array<{id: string; key: string}>};
      expect(depsA.blocks).toHaveLength(1);
      expect(depsA.blocks[0]!.key).toBe(b.key);

      // C blocked_by B -> B blocks C
      const addCB = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${c.key}/dependencies`, 'POST', {
        targetKey: b.key,
        type: 'blocked_by',
      });
      expect(addCB.status).toBe(201);

      // Transitive cycle C blocks A -> 409 dependency_cycle
      const cycleRes = await jsonReq(`http://localhost/api/workspaces/acme/tasks/${c.key}/dependencies`, 'POST', {
        targetKey: a.key,
        type: 'blocks',
      });
      expect(cycleRes.status).toBe(409);
      expect(await cycleRes.json()).toEqual({code: 'dependency_cycle'});

      // Symmetric relates_to deduplicates
      const rel1 = (await (
        await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies`, 'POST', {targetKey: c.key, type: 'relates_to'})
      ).json()) as {relatesTo: Array<{id: string}>};
      const rel2 = (await (
        await jsonReq(`http://localhost/api/workspaces/acme/tasks/${c.key}/dependencies`, 'POST', {targetKey: a.key, type: 'relates_to'})
      ).json()) as {relatesTo: Array<{id: string}>};
      expect(rel1.relatesTo).toHaveLength(1);
      expect(rel2.relatesTo).toHaveLength(1);
      expect(rel2.relatesTo[0]!.id).toBe(rel1.relatesTo[0]!.id);

      // blockedByCount on list and detail
      const listRes = (await (await fetch('http://localhost/api/workspaces/acme/tasks?project=OXY')).json()) as {
        tasks: Array<{id: string; blockedByCount?: number}>;
      };
      expect(listRes.tasks.find((t) => t.id === b.id)!.blockedByCount).toBe(1);
      expect(listRes.tasks.find((t) => t.id === c.id)!.blockedByCount).toBe(1);

      // Completing A drops B's blockedByCount to 0
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}`, 'PATCH', {statusId: 'done'})).status).toBe(200);
      const bDetail = (await (await fetch(`http://localhost/api/workspaces/acme/tasks/${b.key}`)).json()) as {
        task: {blockedByCount: number};
        dependencies: {blocks: Array<{id: string}>; blockedBy: Array<{id: string}>};
      };
      expect(bDetail.task.blockedByCount).toBe(0);
      expect(bDetail.dependencies.blockedBy).toHaveLength(1);
      expect(bDetail.dependencies.blocks).toHaveLength(1);

      // Delete dependency
      const depId = depsA.blocks[0]!.id;
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${a.key}/dependencies/${depId}`, 'DELETE')).status).toBe(204);

      // Cascade delete on task delete
      expect((await jsonReq(`http://localhost/api/workspaces/acme/tasks/${b.key}`, 'DELETE')).status).toBe(204);
      const cDetail = (await (await fetch(`http://localhost/api/workspaces/acme/tasks/${c.key}`)).json()) as {
        dependencies: {blockedBy: Array<{id: string}>; relatesTo: Array<{id: string}>};
      };
      expect(cDetail.dependencies.blockedBy).toHaveLength(0);
      expect(cDetail.dependencies.relatesTo).toHaveLength(1);
      session.mockRestore();
    } finally {
      for (const key of keysToClean) {
        deleteTask(workspace.id, key, 'u_ada');
      }
      db.memberships = db.memberships.filter((m) => m.userId !== 'u_guest_t70');
    }
  });
});
