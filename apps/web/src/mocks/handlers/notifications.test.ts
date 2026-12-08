import {Notification, NotificationList, ReadAllNotificationsResponse} from '@oxygen-pm/shared';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {
  listMockNotifications,
  markAllMockNotificationsRead,
  markMockNotificationRead,
} from './notifications';

describe('MSW notification handlers', () => {
  const initialSnapshot = db.notifications.map((n) => ({...n}));

  beforeEach(() => {
    db.notifications.splice(0, db.notifications.length, ...initialSnapshot.map((n) => ({...n})));
  });

  afterEach(() => {
    db.notifications.splice(0, db.notifications.length, ...initialSnapshot.map((n) => ({...n})));
  });

  it('seeds realistic notifications (including unread and viaAgent) and lists newest first', () => {
    const list = NotificationList.parse(listMockNotifications('w_acme', 'u_ada'));
    expect(list.notifications.length).toBeGreaterThanOrEqual(2);
    expect(list.unreadCount).toBe(2);
    expect(list.notifications.some((n) => n.viaAgent)).toBe(true);
    expect(list.notifications[0]!.createdAt >= list.notifications[1]!.createdAt).toBe(true);

    const unreadOnly = NotificationList.parse(listMockNotifications('w_acme', 'u_ada', {unreadOnly: true}));
    expect(unreadOnly.notifications).toHaveLength(2);
    expect(unreadOnly.unreadCount).toBe(2);

    const limited = NotificationList.parse(listMockNotifications('w_acme', 'u_ada', {limit: 1}));
    expect(limited.notifications).toHaveLength(1);
    expect(limited.unreadCount).toBe(2);
  });

  it('enforces own-user and workspace isolation on mark-read and rejects NUL-byte IDs', () => {
    const targetId = db.notifications[0]!.id;

    // Another user cannot mark Ada's notification read
    expect(markMockNotificationRead('w_acme', 'u_p1', targetId)).toBeNull();
    // Wrong workspace cannot mark it read
    expect(markMockNotificationRead('w_other', 'u_ada', targetId)).toBeNull();
    // NUL-byte ID returns null (404)
    expect(markMockNotificationRead('w_acme', 'u_ada', 'bad\0id')).toBeNull();

    const updated = Notification.parse(markMockNotificationRead('w_acme', 'u_ada', targetId));
    expect(updated.readAt).not.toBeNull();
    expect(listMockNotifications('w_acme', 'u_ada').unreadCount).toBe(1);
  });

  it('marks all unread notifications for the user in the workspace read without affecting other users', () => {
    db.notifications.push({
      id: 'notif_other_user',
      workspaceId: 'w_acme',
      userId: 'u_p1',
      type: 'assigned',
      title: 'Assigned to OXY-9',
      body: 'Other user task',
      taskKey: 'OXY-9',
      actorId: 'u_ada',
      actorName: 'Ada Lovelace',
      viaAgent: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    });

    const res = ReadAllNotificationsResponse.parse(markAllMockNotificationsRead('w_acme', 'u_ada'));
    expect(res).toEqual({unreadCount: 0});
    expect(listMockNotifications('w_acme', 'u_ada').unreadCount).toBe(0);
    expect(listMockNotifications('w_acme', 'u_p1').unreadCount).toBe(1);
  });
});
