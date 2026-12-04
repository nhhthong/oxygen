import {DEFAULT_TASK_STATUSES, TaskPriority, type Task} from '@oxygen-pm/shared';

/** Task list filters, as kept in the URL. `assignee: 'none'` means unassigned; `status` is a status name. */
export type TaskFilters = {
  status?: string;
  priority?: TaskPriority;
  assignee?: string;
  label?: string;
  project?: string;
  q?: string;
};

export const FILTER_PARAMS = ['status', 'priority', 'assignee', 'label', 'project', 'q'] as const;

/** Reads the filters from URL params; unknown params and an invalid priority are dropped. */
export function parseTaskFilters(params: URLSearchParams): TaskFilters {
  const filters: TaskFilters = {};
  for (const name of FILTER_PARAMS) {
    const value = params.get(name);
    if (!value) continue;
    if (name === 'priority') {
      const priority = TaskPriority.safeParse(value);
      if (priority.success) filters.priority = priority.data;
    } else filters[name] = value;
  }
  return filters;
}

/** Tasks matching every set filter; `q` matches key or title, ignoring case. */
export function filterTasks(tasks: Task[], filters: TaskFilters): Task[] {
  const q = filters.q?.trim().toLowerCase();
  return tasks.filter(
    (task) =>
      (!filters.status || task.status.name === filters.status) &&
      (!filters.priority || task.priority === filters.priority) &&
      (!filters.assignee || (task.assigneeId ?? 'none') === filters.assignee) &&
      (!filters.label || task.labels.includes(filters.label)) &&
      (!filters.project || task.projectId === filters.project) &&
      (!q || task.key.toLowerCase().includes(q) || task.title.toLowerCase().includes(q)),
  );
}

const DEFAULT_ORDER = DEFAULT_TASK_STATUSES.map((s) => s.name);
const rank = (name: string) => {
  const i = DEFAULT_ORDER.indexOf(name);
  return i === -1 ? DEFAULT_ORDER.length : i;
};

/** Distinct status names of the tasks, default statuses first in their order. */
export const statusNames = (tasks: Task[]) =>
  [...new Set(tasks.map((task) => task.status.name))].sort((a, b) => rank(a) - rank(b));
