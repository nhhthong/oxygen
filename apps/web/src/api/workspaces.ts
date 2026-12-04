import {
  InviteMembersResponse,
  Workspace,
  WorkspaceHome,
  type CreateWorkspaceRequest,
  type InviteMembersRequest,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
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

export function inviteMembers(slug: string, body: InviteMembersRequest) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/invites`, {
    method: 'POST',
    body,
    response: InviteMembersResponse,
  });
}

export function useInviteMembers(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: InviteMembersRequest) => inviteMembers(slug, body),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'invites']}),
  });
}
