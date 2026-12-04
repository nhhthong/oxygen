import {describe, expect, it} from 'vitest';
import {BulkUpdateTasksRequest, CreateTaskRequest, DEFAULT_TASK_STATUSES, Task, TaskKey, TaskListQuery, isOpenStatus} from './task';

const task = {
  id: 't_1',
  key: 'OXY-123',
  projectId: 'p_oxy',
  title: 'Ship the landing page',
  description: '',
  status: DEFAULT_TASK_STATUSES[1],
  priority: 'high',
  assigneeId: 'u_ada',
  dueDate: '2026-12-10',
  labels: ['web'],
  creatorId: 'u_ada',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-02T09:00:00.000Z',
};

describe('Task', () => {
  it('accepts a full task', () => {
    expect(Task.parse(task)).toEqual(task);
  });

  it('allows no assignee and no due date', () => {
    expect(Task.safeParse({...task, assigneeId: null, dueDate: null}).success).toBe(true);
  });

  it.each(['oxy-1', 'OXY', 'OXY-', 'OXY-0x1', 'O-1'])('rejects the key %s', (key) => {
    expect(TaskKey.safeParse(key).success).toBe(false);
  });

  it('rejects an unknown priority and a timestamp as due date', () => {
    expect(Task.safeParse({...task, priority: 'critical'}).success).toBe(false);
    expect(Task.safeParse({...task, dueDate: '2026-12-10T00:00:00Z'}).success).toBe(false);
  });
});

describe('default statuses', () => {
  it('is the decided set, in order', () => {
    expect(DEFAULT_TASK_STATUSES.map((s) => s.name)).toEqual(['Backlog', 'Todo', 'In Progress', 'In Review', 'Done', 'Canceled']);
  });

  it('treats done and canceled as closed', () => {
    expect(DEFAULT_TASK_STATUSES.filter(isOpenStatus).map((s) => s.id)).toEqual(['backlog', 'todo', 'in_progress', 'in_review']);
  });
});

describe('TaskListQuery', () => {
  it('reads search params', () => {
    const params = new URLSearchParams('assignee=me&status=open&sort=due&limit=5');
    expect(TaskListQuery.parse(Object.fromEntries(params))).toEqual({assignee: 'me', status: 'open', sort: 'due', limit: 5});
  });

  it('takes a project key', () => {
    expect(TaskListQuery.parse({project: 'OXY'})).toEqual({project: 'OXY'});
    expect(TaskListQuery.safeParse({project: 'oxy'}).success).toBe(false);
  });

  it('rejects a limit out of range', () => {
    expect(TaskListQuery.safeParse({limit: '0'}).success).toBe(false);
    expect(TaskListQuery.safeParse({limit: '501'}).success).toBe(false);
  });
});

describe('BulkUpdateTasksRequest', () => {
  it('needs a task and something to change', () => {
    expect(BulkUpdateTasksRequest.safeParse({taskIds: ['t1'], statusId: 'done'}).success).toBe(true);
    expect(BulkUpdateTasksRequest.safeParse({taskIds: ['t1'], assigneeId: null}).success).toBe(true);
    expect(BulkUpdateTasksRequest.safeParse({taskIds: ['t1']}).success).toBe(false);
    expect(BulkUpdateTasksRequest.safeParse({taskIds: [], statusId: 'done'}).success).toBe(false);
  });
});

describe('CreateTaskRequest', () => {
  it('trims the title and defaults priority and assignee', () => {
    expect(CreateTaskRequest.parse({projectId: 'p', title: ' Fix it '})).toEqual({
      projectId: 'p',
      title: 'Fix it',
      priority: 'none',
      assigneeId: null,
    });
  });
  it('rejects a blank title', () => expect(CreateTaskRequest.safeParse({projectId: 'p', title: '  '}).success).toBe(false));
});
