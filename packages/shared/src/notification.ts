import {z} from 'zod';

export const NotificationType = z.enum(['assigned', 'mentioned', 'commented', 'task_updated', 'agent_action']);
export type NotificationType = z.infer<typeof NotificationType>;

export const Notification = z.object({
  id: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  type: NotificationType,
  title: z.string(),
  body: z.string().nullable(),
  taskKey: z.string().nullable(),
  actorId: z.string().nullable(),
  actorName: z.string().nullable().optional(),
  viaAgent: z.boolean(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Notification = z.infer<typeof Notification>;

export const NotificationList = z.object({
  notifications: z.array(Notification),
  unreadCount: z.number().int().min(0),
});
export type NotificationList = z.infer<typeof NotificationList>;

export const NotificationsQuery = z.object({
  unreadOnly: z
    .preprocess((val) => {
      if (val === 'true' || val === '1') return true;
      if (val === 'false' || val === '0') return false;
      return val;
    }, z.boolean())
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
export type NotificationsQuery = z.infer<typeof NotificationsQuery>;

export const ReadAllNotificationsResponse = z.object({
  unreadCount: z.number().int().min(0),
});
export type ReadAllNotificationsResponse = z.infer<typeof ReadAllNotificationsResponse>;
