import {
  AcceptInviteResponse,
  InviteMembersResponse,
  InvitePreviewResponse,
  LabelList,
  SavedView,
  SavedViewList,
  Workspace,
  WorkspaceHome,
  WorkspaceLabel,
  type CreateLabelRequest,
  type CreateSavedViewRequest,
  type CreateWorkspaceRequest,
  type InviteMembersRequest,
  type UpdateLabelRequest,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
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

export function getInvitePreview(token: string) {
  return apiRequest(`/invites/${encodeURIComponent(token)}`, {response: InvitePreviewResponse});
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: ['invites', token],
    queryFn: () => getInvitePreview(token),
    enabled: token.length > 0,
    retry: false,
  });
}

export function acceptInvite(token: string) {
  return apiRequest(`/invites/${encodeURIComponent(token)}/accept`, {
    method: 'POST',
    response: AcceptInviteResponse,
  });
}

export function useAcceptInvite(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({queryKey: ['session']}),
        queryClient.invalidateQueries({queryKey: ['workspaces']}),
      ]),
  });
}

export function getLabels(slug: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/labels`, {response: LabelList});
}

export function useLabels(slug: string) {
  return useQuery({queryKey: ['workspaces', slug, 'labels'], queryFn: () => getLabels(slug)});
}

export function createLabel(slug: string, body: CreateLabelRequest) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/labels`, {
    method: 'POST',
    body,
    response: WorkspaceLabel,
  });
}

export function useCreateLabel(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateLabelRequest) => createLabel(slug, body),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'labels']}),
  });
}

export function updateLabel(slug: string, labelId: string, body: UpdateLabelRequest) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/labels/${encodeURIComponent(labelId)}`, {
    method: 'PATCH',
    body,
    response: WorkspaceLabel,
  });
}

export function useUpdateLabel(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({labelId, body}: {labelId: string; body: UpdateLabelRequest}) => updateLabel(slug, labelId, body),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'labels']}),
  });
}

export function deleteLabel(slug: string, labelId: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/labels/${encodeURIComponent(labelId)}`, {
    method: 'DELETE',
    response: z.undefined(),
  });
}

export function useDeleteLabel(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (labelId: string) => deleteLabel(slug, labelId),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'labels']}),
  });
}

export function getSavedViews(slug: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/views`, {response: SavedViewList});
}

export function useSavedViews(slug: string) {
  return useQuery({queryKey: ['workspaces', slug, 'views'], queryFn: () => getSavedViews(slug)});
}

export function createSavedView(slug: string, body: CreateSavedViewRequest) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/views`, {
    method: 'POST',
    body,
    response: SavedView,
  });
}

export function useCreateSavedView(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSavedViewRequest) => createSavedView(slug, body),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'views']}),
  });
}

export function deleteSavedView(slug: string, viewId: string) {
  return apiRequest(`/workspaces/${encodeURIComponent(slug)}/views/${encodeURIComponent(viewId)}`, {
    method: 'DELETE',
    response: z.undefined(),
  });
}

export function useDeleteSavedView(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (viewId: string) => deleteSavedView(slug, viewId),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug, 'views']}),
  });
}
