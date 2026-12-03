import {ConversationDetail, ConversationList} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {apiRequest} from './client';

const path = (slug: string) => `/workspaces/${encodeURIComponent(slug)}/conversations`;
const listKey = (slug: string) => ['workspaces', slug, 'conversations'];
const detailKey = (slug: string, id: string) => [...listKey(slug), id];

export function useConversations(slug: string) {
  return useQuery({queryKey: listKey(slug), queryFn: () => apiRequest(path(slug), {response: ConversationList})});
}

export function useConversation(slug: string, id: string | null) {
  return useQuery({
    queryKey: detailKey(slug, id ?? ''),
    queryFn: () => apiRequest(`${path(slug)}/${encodeURIComponent(id!)}`, {response: ConversationDetail}),
    enabled: id !== null,
  });
}

/** Sends a message: to the given conversation, or starting a new one. Returns the updated conversation. */
export function useSendMessage(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({conversationId, text}: {conversationId: string | null; text: string}) =>
      apiRequest(conversationId ? `${path(slug)}/${encodeURIComponent(conversationId)}/messages` : path(slug), {
        method: 'POST',
        body: {text},
        response: ConversationDetail,
      }),
    onSuccess: (detail) => {
      queryClient.setQueryData(detailKey(slug, detail.conversation.id), detail);
      return queryClient.invalidateQueries({queryKey: listKey(slug), exact: true});
    },
  });
}
