import {ApiTokenList, CreateApiTokenResponse, type CreateApiTokenRequest} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {z} from 'zod';
import {apiRequest} from './client';

const TOKENS = ['tokens'];

export function useApiTokens() {
  return useQuery({queryKey: TOKENS, queryFn: () => apiRequest('/tokens', {response: ApiTokenList})});
}

export function useCreateApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateApiTokenRequest) => apiRequest('/tokens', {method: 'POST', body: request, response: CreateApiTokenResponse}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: TOKENS}),
  });
}

export function useRevokeApiToken() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/tokens/${encodeURIComponent(id)}`, {method: 'DELETE', response: z.undefined()}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: TOKENS}),
  });
}
