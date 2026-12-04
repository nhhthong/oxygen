import {describe, expect, it} from 'vitest';
import {DEFAULT_TASK_STATUSES, Task} from '@oxygen-pm/shared';
import {formatSort, groupKey, groupOrder, parseSort} from './groupTasks';

const [backlog, todo, , , done] = DEFAULT_TASK_STATUSES;
const task = (over: Partial<Task>): Task =>
  Task.parse({
    id: 't',
    key: 'OXY-1',
    projectId: 'p_oxy',
    title: 'A task',
    description: '',
    status: todo,
    priority: 'none',
    assigneeId: null,
    creatorId: 'u_ada',
    dueDate: null,
    labels: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  });
const tasks = [
  task({status: done, priority: 'low', assigneeId: 'u_b'}),
  task({status: backlog, priority: 'urgent', assigneeId: null}),
  task({status: todo, priority: 'none', assigneeId: 'u_a'}),
];
const members = [
  {id: 'u_a', name: 'Zoe'},
  {id: 'u_b', name: 'Ada'},
];

describe('groupKey', () => {
  it('keys by status name, assignee id or "none", and priority', () => {
    expect(groupKey(tasks[0]!, 'status')).toBe('Done');
    expect(groupKey(tasks[1]!, 'assignee')).toBe('none');
    expect(groupKey(tasks[1]!, 'priority')).toBe('urgent');
  });
});

describe('groupOrder', () => {
  it('orders statuses as the default set does', () => expect(groupOrder('status', tasks, members)).toEqual(['Backlog', 'Todo', 'Done']));
  it('orders assignees by name with unassigned last', () => expect(groupOrder('assignee', tasks, members)).toEqual(['u_b', 'u_a', 'none']));
  it('orders priority from urgent to none', () =>
    expect(groupOrder('priority', tasks, members)).toEqual(['urgent', 'high', 'medium', 'low', 'none']));
});

describe('parseSort', () => {
  it('reads "key" as ascending and "-key" as descending', () => {
    expect(parseSort('dueDate')).toEqual([{sortKey: 'dueDate', direction: 'ascending'}]);
    expect(parseSort('-dueDate')).toEqual([{sortKey: 'dueDate', direction: 'descending'}]);
  });
  it('falls back to key ascending for a missing or unknown key', () => {
    expect(parseSort(null)).toEqual([{sortKey: 'key', direction: 'ascending'}]);
    expect(parseSort('-labels')).toEqual([{sortKey: 'key', direction: 'ascending'}]);
  });
});

describe('formatSort', () => {
  it('round-trips with parseSort and leaves the default out of the URL', () => {
    expect(formatSort(parseSort('-dueDate'))).toBe('-dueDate');
    expect(formatSort(parseSort('priority'))).toBe('priority');
    expect(formatSort(parseSort(null))).toBeNull();
    expect(formatSort([])).toBeNull();
  });
});
