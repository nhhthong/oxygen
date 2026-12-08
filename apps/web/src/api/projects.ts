import {
  ProjectDetail,
  ProjectList,
  ProjectMemberList,
  ProjectStatusListResponse,
  ProjectSummary,
  TaskStatus,
  type AddProjectMemberRequest,
  type CreateProjectRequest,
  type CreateProjectStatusRequest,
  type ReorderProjectStatusesRequest,
  type UpdateProjectRequest,
  type UpdateProjectStatusRequest,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

export function useProjects(slug: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'projects'],
    queryFn: () => apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects`, {response: ProjectList}),
  });
}

export function useProject(slug: string, key: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'projects', key],
    queryFn: () =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}`, {response: ProjectDetail}),
  });
}

/** Lists explicit project members for a project (used to manage private-project access). */
export function useProjectMembers(slug: string, key: string, enabled = true) {
  return useQuery({
    queryKey: ['workspaces', slug, 'projects', key, 'members'],
    queryFn: () =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/members`, {
        response: ProjectMemberList,
      }),
    enabled,
  });
}

/** Grants a workspace member explicit access to a project and refreshes workspace queries. */
export function useAddProjectMember(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: AddProjectMemberRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/members`, {
        method: 'POST',
        body: request,
        response: ProjectMemberList,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Revokes a user's explicit project membership and refreshes workspace queries. */
export function useRemoveProjectMember(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiRequest(
        `/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/members/${encodeURIComponent(userId)}`,
        {method: 'DELETE', response: z.undefined()},
      ),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Creates a project, then refetches the workspace's queries so the list and the side nav show it. */
export function useCreateProject(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateProjectRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects`, {method: 'POST', body: request, response: ProjectSummary}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Updates a project's metadata or status, then refetches the workspace's queries so header, list, and nav stay current. */
export function useUpdateProject(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: UpdateProjectRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: request,
        response: ProjectSummary,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Permanently deletes a project and refreshes workspace queries without refetching the deleted project detail. */
export function useDeleteProject(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}`, {
        method: 'DELETE',
        response: z.undefined(),
      }),
    onSuccess: () => {
      void queryClient.cancelQueries({queryKey: ['workspaces', slug, 'projects', key]});
      void queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'projects', key], refetchType: 'none'});
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', slug],
        predicate: (q) => !(q.queryKey[2] === 'projects' && q.queryKey[3] === key),
      });
    },
  });
}

/** Creates a custom workflow status on a project and refreshes workspace queries. */
export function useCreateProjectStatus(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateProjectStatusRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/statuses`, {
        method: 'POST',
        body: request,
        response: TaskStatus,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Renames or recategorizes a project's workflow status and refreshes workspace queries. */
export function useUpdateProjectStatus(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({statusId, ...request}: UpdateProjectStatusRequest & {statusId: string}) =>
      apiRequest(
        `/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/statuses/${encodeURIComponent(statusId)}`,
        {method: 'PATCH', body: request, response: TaskStatus},
      ),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Reorders a project's workflow statuses and refreshes workspace queries. */
export function useReorderProjectStatuses(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ReorderProjectStatusesRequest) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/statuses/reorder`, {
        method: 'PUT',
        body: request,
        response: ProjectStatusListResponse,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

/** Deletes a project's workflow status, optionally reassigning its tasks, and refreshes workspace queries. */
export function useDeleteProjectStatus(slug: string, key: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({statusId, replacementStatusId}: {statusId: string; replacementStatusId?: string}) => {
      const qs = replacementStatusId ? `?replacementStatusId=${encodeURIComponent(replacementStatusId)}` : '';
      return apiRequest(
        `/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(key)}/statuses/${encodeURIComponent(statusId)}${qs}`,
        {method: 'DELETE', response: ProjectStatusListResponse},
      );
    },
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}
