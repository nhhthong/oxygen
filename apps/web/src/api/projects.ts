import {ProjectDetail, ProjectList, ProjectSummary, type CreateProjectRequest} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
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
