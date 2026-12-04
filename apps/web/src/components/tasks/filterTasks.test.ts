import {describe, expect, it} from 'vitest';
import {DEFAULT_TASK_STATUSES, Task} from '@oxygen-pm/shared';
import {filterTasks, parseTaskFilters, statusNames} from './filterTasks';

const [backlog, todo, , , done] = DEFAULT_TASK_STATUSES;
const task = (over: Partial<Task>): Task =>
  Task.parse({
    id: 't_x',
    key: 'OXY-1',
    projectId: 'p_oxy',
    title: 'Write the landing copy',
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
  task({id: 'a', key: 'OXY-1', title: 'Fix login bug', status: todo, priority: 'urgent', assigneeId: 'u_ada', labels: ['bug']}),
  task({id: 'b', key: 'OXY-2', title: 'Write docs', status: done, priority: 'low', labels: ['docs']}),
  task({id: 'c', key: 'MOB-7', projectId: 'p_mob', title: 'Login screen', status: backlog, priority: 'urgent', assigneeId: 'u_p1'}),
];
const ids = (filters: Parameters<typeof filterTasks>[1]) => filterTasks(tasks, filters).map((t) => t.id);

describe('filterTasks', () => {
  it('keeps every task with no filter', () => expect(ids({})).toEqual(['a', 'b', 'c']));
  it('filters by status name', () => expect(ids({status: 'Done'})).toEqual(['b']));
  it('filters by priority', () => expect(ids({priority: 'urgent'})).toEqual(['a', 'c']));
  it('filters by assignee, and "none" means unassigned', () => {
    expect(ids({assignee: 'u_p1'})).toEqual(['c']);
    expect(ids({assignee: 'none'})).toEqual(['b']);
  });
  it('filters by label', () => expect(ids({label: 'bug'})).toEqual(['a']));
  it('filters by project id', () => expect(ids({project: 'p_mob'})).toEqual(['c']));
  it('searches key and title, ignoring case and outer spaces', () => {
    expect(ids({q: '  LOGIN '})).toEqual(['a', 'c']);
    expect(ids({q: 'mob-7'})).toEqual(['c']);
  });
  it('combines filters with AND', () => expect(ids({priority: 'urgent', q: 'screen'})).toEqual(['c']));
});

describe('parseTaskFilters', () => {
  it('reads known params and drops a bad priority', () => {
    const params = new URLSearchParams('status=Done&priority=huge&assignee=none&label=bug&project=p_mob&q=x&view=mine');
    expect(parseTaskFilters(params)).toEqual({status: 'Done', assignee: 'none', label: 'bug', project: 'p_mob', q: 'x'});
  });
});

describe('statusNames', () => {
  it('lists the names in default status order, custom ones last', () => {
    const custom = task({id: 'd', status: {id: 'qa', name: 'QA', category: 'started'}});
    expect(statusNames([...tasks, custom])).toEqual(['Backlog', 'Todo', 'Done', 'QA']);
  });
});
