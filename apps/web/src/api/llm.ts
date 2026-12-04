import {LlmKeySettings, type SaveLlmKeyRequest} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

const path = (slug: string) => `/workspaces/${encodeURIComponent(slug)}/llm-key`;
const key = (slug: string) => ['workspaces', slug, 'llm-key'];

export function useLlmKey(slug: string) {
  return useQuery({queryKey: key(slug), queryFn: () => apiRequest(path(slug), {response: LlmKeySettings})});
}

export function useSaveLlmKey(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: SaveLlmKeyRequest) => apiRequest(path(slug), {method: 'PUT', body: request, response: LlmKeySettings}),
    onSuccess: (settings) => queryClient.setQueryData(key(slug), settings),
  });
}

export function useRemoveLlmKey(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest(path(slug), {method: 'DELETE', response: z.undefined()}),
    onSuccess: () => queryClient.setQueryData(key(slug), {key: null} satisfies LlmKeySettings),
  });
}
