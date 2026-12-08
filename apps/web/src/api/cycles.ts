import {
  CompleteCycleResponse,
  Cycle,
  CycleAnalytics,
  CycleList,
  type CompleteCycleRequest,
  type CreateCycleRequest,
  type UpdateCycleRequest,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

const cyclesPath = (slug: string, projectKey: string) =>
  `/workspaces/${encodeURIComponent(slug)}/projects/${encodeURIComponent(projectKey)}/cycles`;

export function useCycles(slug: string, projectKey: string) {
  return useQuery({
    queryKey: ['workspaces', slug, 'projects', projectKey, 'cycles'],
    queryFn: () => apiRequest(cyclesPath(slug, projectKey), {response: CycleList}),
    enabled: Boolean(slug && projectKey),
  });
}

export function useCycleAnalytics(slug: string, projectKey: string, cycleId: string | null) {
  return useQuery({
    queryKey: ['workspaces', slug, 'projects', projectKey, 'cycles', cycleId, 'analytics'],
    queryFn: () =>
      apiRequest(`${cyclesPath(slug, projectKey)}/${encodeURIComponent(cycleId!)}/analytics`, {
        response: CycleAnalytics,
      }),
    enabled: Boolean(slug && projectKey && cycleId),
  });
}

export function useCreateCycle(slug: string, projectKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateCycleRequest) =>
      apiRequest(cyclesPath(slug, projectKey), {method: 'POST', body: request, response: Cycle}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useUpdateCycle(slug: string, projectKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({cycleId, ...request}: UpdateCycleRequest & {cycleId: string}) =>
      apiRequest(`${cyclesPath(slug, projectKey)}/${encodeURIComponent(cycleId)}`, {
        method: 'PATCH',
        body: request,
        response: Cycle,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useDeleteCycle(slug: string, projectKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cycleId: string) =>
      apiRequest(`${cyclesPath(slug, projectKey)}/${encodeURIComponent(cycleId)}`, {
        method: 'DELETE',
        response: z.undefined(),
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}

export function useCompleteCycle(slug: string, projectKey: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({cycleId, ...request}: CompleteCycleRequest & {cycleId: string}) =>
      apiRequest(`${cyclesPath(slug, projectKey)}/${encodeURIComponent(cycleId)}/complete`, {
        method: 'POST',
        body: request,
        response: CompleteCycleResponse,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspaces', slug]}),
  });
}
