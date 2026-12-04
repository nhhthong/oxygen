import {InviteList, MemberList, type UpdateMemberRoleRequest, type WorkspaceRole} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

const path = (slug: string) => `/workspaces/${encodeURIComponent(slug)}`;

export function useMembers(slug: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'members'],
    queryFn: () => apiRequest(`${path(slug)}/members`, {response: MemberList}),
  });
}

/** Invitations not yet accepted; the API shows them to owners and admins only. */
export function usePendingInvites(slug: string, enabled: boolean) {
  return useQuery({
    queryKey: ['workspaces', slug, 'invites'],
    queryFn: () => apiRequest(`${path(slug)}/invites`, {response: InviteList}),
    enabled,
  });
}

function useRefreshMembers(slug: string) {
  const queryClient = useQueryClient();
  // Members also show as assignees and project members elsewhere.
  return () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]});
}

export function useChangeMemberRole(slug: string) {
  const refresh = useRefreshMembers(slug);
  return useMutation({
    mutationFn: ({userId, role}: {userId: string; role: WorkspaceRole}) =>
      apiRequest(`${path(slug)}/members/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        body: {role} satisfies UpdateMemberRoleRequest,
        response: z.undefined(),
      }),
    onSettled: refresh,
  });
}

export function useRemoveMember(slug: string) {
  const refresh = useRefreshMembers(slug);
  return useMutation({
    mutationFn: (userId: string) => apiRequest(`${path(slug)}/members/${encodeURIComponent(userId)}`, {method: 'DELETE', response: z.undefined()}),
    onSettled: refresh,
  });
}
