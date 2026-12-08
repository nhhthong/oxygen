import {ProjectDetail, ProjectList, ProjectSummary, type CreateProjectRequest, type UpdateProjectRequest} from '@oxygen-pm/shared';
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
