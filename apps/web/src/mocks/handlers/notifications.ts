import {
  NotificationsQuery,
  type ApiErrorBody,
  type Notification,
  type NotificationList,
  type ReadAllNotificationsResponse,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';
import {workspaceAccess} from './access';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

export function listMockNotifications(
  workspaceId: string,
  userId: string,
  query: NotificationsQuery = {},
): NotificationList {
  const limit = query.limit ?? 50;
  const allOwn = db.notifications.filter((n) => n.workspaceId === workspaceId && n.userId === userId);
  const unreadCount = allOwn.filter((n) => n.readAt === null).length;
  const filtered = query.unreadOnly ? allOwn.filter((n) => n.readAt === null) : allOwn;
  const notifications = [...filtered]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, limit);
  return {notifications, unreadCount};
}

export function markMockNotificationRead(
  workspaceId: string,
  userId: string,
  id: string,
  now = new Date(),
): Notification | null {
  if (!id || id.includes('\0')) return null;
  const found = db.notifications.find((n) => n.id === id && n.workspaceId === workspaceId && n.userId === userId);
  if (!found) return null;
  if (!found.readAt) {
    found.readAt = now.toISOString();
  }
  return found;
}

export function markAllMockNotificationsRead(
  workspaceId: string,
  userId: string,
  now = new Date(),
): ReadAllNotificationsResponse {
  const at = now.toISOString();
  for (const n of db.notifications) {
    if (n.workspaceId === workspaceId && n.userId === userId && n.readAt === null) {
      n.readAt = at;
    }
  }
  return {unreadCount: 0};
}

export const notificationHandlers = [
  http.get('*/api/workspaces/:slug/notifications', ({request, params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);

    const url = new URL(request.url);
    const rawQuery: Record<string, string> = {};
    for (const [k, v] of url.searchParams.entries()) {
      rawQuery[k] = v;
    }
    const parsed = NotificationsQuery.safeParse(rawQuery);
    if (!parsed.success) return error('invalid_request', 400);

    return HttpResponse.json(listMockNotifications(access.workspace.id, db.sessionUserId!, parsed.data));
  }),
  http.patch('*/api/workspaces/:slug/notifications/:id/read', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);

    const updated = markMockNotificationRead(access.workspace.id, db.sessionUserId!, String(params.id));
    if (!updated) return error('notification_not_found', 404);
    return HttpResponse.json(updated);
  }),
  http.post('*/api/workspaces/:slug/notifications/read-all', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);

    return HttpResponse.json(markAllMockNotificationsRead(access.workspace.id, db.sessionUserId!));
  }),
];
