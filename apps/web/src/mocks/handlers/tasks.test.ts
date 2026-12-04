import {describe, expect, it} from 'vitest';
import {db} from '../db';
import {bulkUpdate, createTask} from './tasks';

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
