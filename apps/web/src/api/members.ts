import {MemberList} from '@oxygen-pm/shared';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function useMembers(slug: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'members'],
    queryFn: () => apiRequest(`/workspaces/${encodeURIComponent(slug)}/members`, {response: MemberList}),
  });
}
