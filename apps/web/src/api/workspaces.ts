import {Workspace, WorkspaceHome, type CreateWorkspaceRequest} from '@oxygen-pm/shared';
import {useMutation, useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function getWorkspaceHome(slug: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}`, {response: WorkspaceHome});
}

export function useWorkspaceHome(slug: string) {
  return useQuery({queryKey: ['workspaces', slug, 'home'], queryFn: () => getWorkspaceHome(slug)});
}

export function createWorkspace(body: CreateWorkspaceRequest) {
  return apiRequest('/workspaces', {method: 'POST', body, response: Workspace});
}

export function useCreateWorkspace() {
  return useMutation({mutationFn: createWorkspace});
}
