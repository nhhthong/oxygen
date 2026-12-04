import {
  PresignAttachmentResponse,
  Task,
  TaskAttachment,
  TaskDetail,
  TaskList,
  type BulkUpdateTasksRequest,
  type ConfirmAttachmentRequest,
  type CreateTaskRequest,
  type PresignAttachmentRequest,
  type TaskListQuery,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {apiRequest} from './client';

export function listTasks(slug: string, query: TaskListQuery) {
  const params = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks?${params}`, {response: TaskList});
}

export function useTasks(slug: string, query: TaskListQuery) {
  return useQuery({queryKey: ['workspaces', slug, 'tasks', query], queryFn: () => listTasks(slug, query)});
}

export function useTask(slug: string, key: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'tasks', 'detail', key],
    queryFn: () => apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(key)}`, {response: TaskDetail}),
  });
}

/** Sets the status or assignee of several tasks, then refetches every task query of the workspace. */
export function useBulkUpdateTasks(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: BulkUpdateTasksRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks`, {method: 'PATCH', body: request, response: TaskList}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks']}),
  });
}

/** Creates a task, then refetches the workspace's queries (task lists, project numbers, Home). */
export function useCreateTask(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateTaskRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks`, {method: 'POST', body: request, response: Task}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function usePresignAttachment(slug: string, key: string) {
  return useMutation({
    mutationFn: (request: PresignAttachmentRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(key)}/attachments/presign`, {
        method: 'POST',
        body: request,
        response: PresignAttachmentResponse,
      }),
  });
}

export function useConfirmAttachment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ConfirmAttachmentRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(key)}/attachments`, {
        method: 'POST',
        body: request,
        response: TaskAttachment,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}
