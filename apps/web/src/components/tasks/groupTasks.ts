import {TaskPriority, type Task} from '@oxygen-pm/shared';
import type {TableSortState} from '@astryxdesign/core/Table';
import {statusNames} from './filterTasks';

export const GROUP_FIELDS = ['status', 'assignee', 'priority'] as const;
export type GroupField = (typeof GROUP_FIELDS)[number];
export const parseGroupField = (value: string | null): GroupField | null =>
  GROUP_FIELDS.find((field) => field === value) ?? null;

/** The section a task falls in: status name, assignee id (`none` if unassigned) or priority. */
export function groupKey(task: Task, field: GroupField): string {
  if (field === 'status') return task.status.name;
  if (field === 'assignee') return task.assigneeId ?? 'none';
  return task.priority;
}

/** Section order: default status order; assignees by name, unassigned last; priority urgent → none. */
export function groupOrder(field: GroupField, tasks: Task[], members: {id: string; name: string}[]): string[] {
  if (field === 'status') return statusNames(tasks);
  if (field === 'priority') return [...TaskPriority.options].reverse();
  return [...[...members].sort((a, b) => a.name.localeCompare(b.name)).map((m) => m.id), 'none'];
}

export const SORT_KEYS = ['key', 'title', 'status', 'priority', 'dueDate'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
const DEFAULT_SORT: TableSortState<SortKey> = [{sortKey: 'key', direction: 'ascending'}];

/** `?sort=dueDate` is ascending, `?sort=-dueDate` descending; anything else is the default. */
export function parseSort(value: string | null): TableSortState<SortKey> {
  const descending = value?.startsWith('-') ?? false;
  const sortKey = SORT_KEYS.find((k) => k === (descending ? value!.slice(1) : value));
  return sortKey ? [{sortKey, direction: descending ? 'descending' : 'ascending'}] : DEFAULT_SORT;
}

export const formatSort = (sort: TableSortState<SortKey>): string | null => {
  const [first] = sort;
  if (!first || (first.sortKey === 'key' && first.direction === 'ascending')) return null;
  return first.direction === 'descending' ? `-${first.sortKey}` : first.sortKey;
};
