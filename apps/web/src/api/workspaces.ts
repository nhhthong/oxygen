import {WorkspaceHome} from '@oxygen-pm/shared';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function getWorkspaceHome(slug: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}`, {response: WorkspaceHome});
}

export function useWorkspaceHome(slug: string) {
  return useQuery({queryKey: ['workspaces', slug, 'home'], queryFn: () => getWorkspaceHome(slug)});
}
