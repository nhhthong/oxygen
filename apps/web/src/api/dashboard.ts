import {DashboardSummary, type DashboardRange} from '@oxygen-pm/shared';
import {keepPreviousData, useQuery} from '@tanstack/react-query';
import {apiRequest} from './client';

export function useDashboard(slug: string, range: DashboardRange) {
  return useQuery({
    queryKey: ['workspaces', slug, 'dashboard', range],
    queryFn: () => apiRequest(`/workspaces/${encodeURIComponent(slug)}/dashboard?range=${range}`, {response: DashboardSummary}),
    // Keep the last numbers on screen while another range loads.
    placeholderData: keepPreviousData,
  });
}
