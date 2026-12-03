import {TaskList, type TaskListQuery} from '@oxygen-pm/shared';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function listTasks(slug: string, query: TaskListQuery) {
  const params = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks?${params}`, {response: TaskList});
}

export function useTasks(slug: string, query: TaskListQuery) {
  return useQuery({queryKey: ['workspaces', slug, 'tasks', query], queryFn: () => listTasks(slug, query)});
}
