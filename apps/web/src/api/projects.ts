import {ProjectDetail, ProjectList} from '@oxygen-pm/shared';
import {useQuery} from '@tanstack/react-query';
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
