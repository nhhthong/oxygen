import {
  PresignAttachmentResponse,
  Task,
  TaskAttachment,
  TaskComment,
  TaskDependencies,
  TaskDetail,
  TaskList,
  TaskWatchersResponse,
  type BulkUpdateTasksRequest,
  type ConfirmAttachmentRequest,
  type CreateCommentRequest,
  type CreateTaskDependencyRequest,
  type CreateTaskRequest,
  type PresignAttachmentRequest,
  type TaskListQuery,
  type UpdateCommentRequest,
  type UpdateTaskRequest,
} from '@oxygen-pm/shared';
import {useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {ApiError, apiRequest} from './client';

export function listTasks(slug: string, query: TaskListQuery) {
  const params = new URLSearchParams(
    Object.entries(query)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  );
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/tasks?${params}`, {response: TaskList});
}

export function useTasks(slug: string, query: TaskListQuery) {
  return useQuery({queryKey: ['workspaces', slug, 'tasks', query], queryFn: () => listTasks(slug, query)});
}

export function useInfiniteTasks(slug: string, query: Omit<TaskListQuery, 'cursor'>) {
  return useInfiniteQuery({
    queryKey: ['workspaces', slug, 'tasks', 'infinite', query],
    queryFn: ({pageParam}) => listTasks(slug, pageParam ? {...query, cursor: pageParam} : query),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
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

const taskPath = (slug: string, key: string) => `/workspaces/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(key)}`;

/** Changes fields of one task, then refetches the workspace's queries (detail, lists, board, dashboard). */
export function useUpdateTask(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({key, ...request}: UpdateTaskRequest & {key: string}) =>
      apiRequest(taskPath(slug, key), {method: 'PATCH', body: request, response: Task}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useAddComment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateCommentRequest) =>
      apiRequest(`${taskPath(slug, key)}/comments`, {method: 'POST', body: request, response: TaskComment}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useUpdateComment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({commentId, ...request}: UpdateCommentRequest & {commentId: string}) =>
      apiRequest(`${taskPath(slug, key)}/comments/${encodeURIComponent(commentId)}`, {
        method: 'PATCH',
        body: request,
        response: TaskComment,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

export function useDeleteComment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) =>
      apiRequest(`${taskPath(slug, key)}/comments/${encodeURIComponent(commentId)}`, {
        method: 'DELETE',
        response: z.undefined(),
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

/** Asks for an upload URL, sends the bytes there, then records the attachment on the task. */
export function useUploadAttachment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const meta: PresignAttachmentRequest = {
        filename: file.name,
        contentType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      };
      const {objectKey, uploadUrl} = await apiRequest(`${taskPath(slug, key)}/attachments/presign`, {
        method: 'POST',
        body: meta,
        response: PresignAttachmentResponse,
      });
      const put = await fetch(uploadUrl, {method: 'PUT', headers: {'content-type': meta.contentType}, body: file});
      if (!put.ok) throw new ApiError(put.status, 'upload_failed');
      const body: ConfirmAttachmentRequest = {...meta, objectKey};
      return apiRequest(`${taskPath(slug, key)}/attachments`, {method: 'POST', body, response: TaskAttachment});
    },
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

export function useDeleteAttachment(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) =>
      apiRequest(`${taskPath(slug, key)}/attachments/${encodeURIComponent(attachmentId)}`, {
        method: 'DELETE',
        response: z.undefined(),
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

/** Permanently deletes one task and refreshes workspace lists/board without refetching the deleted task detail. */
export function useDeleteTask(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) => apiRequest(taskPath(slug, key), {method: 'DELETE', response: z.undefined()}),
    onSuccess: (_data, key) => {
      void queryClient.cancelQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]});
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', slug],
        predicate: (q) => !(q.queryKey[2] === 'tasks' && q.queryKey[3] === 'detail' && q.queryKey[4] === key),
      });
    },
  });
}

export function useWatchTask(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`${taskPath(slug, key)}/watch`, {method: 'POST', response: TaskWatchersResponse}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

export function useUnwatchTask(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`${taskPath(slug, key)}/watch`, {method: 'DELETE', response: TaskWatchersResponse}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'tasks', 'detail', key]}),
  });
}

export function useAddDependency(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateTaskDependencyRequest) =>
      apiRequest(`${taskPath(slug, key)}/dependencies`, {method: 'POST', body: request, response: TaskDependencies}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useDeleteDependency(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (depId: string) =>
      apiRequest(`${taskPath(slug, key)}/dependencies/${encodeURIComponent(depId)}`, {
        method: 'DELETE',
        response: z.undefined(),
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}
