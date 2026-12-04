import {DashboardSummary} from '@oxygen-pm/shared';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function useDashboard(slug: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'dashboard'],
    queryFn: () => apiRequest(`/workspaces/${encodeURIComponent(slug)}/dashboard`, {response: DashboardSummary}),
  });
}
