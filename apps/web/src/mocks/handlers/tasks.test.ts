import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {setupServer} from 'msw/node';
import {canDeleteTask} from '@oxygen-pm/shared';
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
});
