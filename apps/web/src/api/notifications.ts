import {
  Notification,
  NotificationList,
  ReadAllNotificationsResponse,
  type NotificationsQuery,
} from '@oxygen-pm/shared';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {apiRequest} from './client';

export function notificationsKey(slug: string) {
  return ['workspaces', slug, 'notifications'] as const;
}

function buildQueryString(query?: NotificationsQuery): string {
  if (!query) return '';
  const params = new URLSearchParams();
  if (query.unreadOnly !== undefined) params.set('unreadOnly', String(query.unreadOnly));
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function useNotifications(slug: string, query?: NotificationsQuery) {
  const normalizedQuery = {
    ...(query?.unreadOnly !== undefined ? {unreadOnly: query.unreadOnly} : {}),
    ...(query?.limit !== undefined ? {limit: query.limit} : {}),
  };
  return useQuery({
    queryKey: [...notificationsKey(slug), normalizedQuery] as const,
    queryFn: () =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/notifications${buildQueryString(query)}`, {
        response: NotificationList,
      }),
    enabled: Boolean(slug),
  });
}

export function useMarkNotificationRead(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        response: Notification,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: notificationsKey(slug)}),
  });
}

export function useMarkAllNotificationsRead(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`/workspaces/${encodeURIComponent(slug)}/notifications/read-all`, {
        method: 'POST',
        response: ReadAllNotificationsResponse,
      }),
    onSuccess: () => queryClient.invalidateQueries({queryKey: notificationsKey(slug)}),
  });
}
