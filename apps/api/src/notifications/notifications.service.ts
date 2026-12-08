import {Injectable, NotFoundException, Optional} from '@nestjs/common';
import type {
  ApiErrorBody,
  Notification,
  NotificationList,
  NotificationsQuery,
  NotificationType,
  ProjectVisibility,
  ReadAllNotificationsResponse,
} from '@oxygen-pm/shared';
import {PrismaService} from '../prisma/prisma.service';
import {RealtimeGateway} from '../realtime/realtime.gateway';

export type TaskNotificationEvent =
  | {
      kind: 'assigned';
      workspaceId: string;
      projectId: string;
      visibility: ProjectVisibility;
      taskKey: string;
      taskTitle: string;
      assigneeId: string;
      actorId: string;
      viaAgent: boolean;
    }
  | {
      kind: 'commented';
      workspaceId: string;
      projectId: string;
      visibility: ProjectVisibility;
      taskId: string;
      taskKey: string;
      taskTitle: string;
      commentBody: string;
      actorId: string;
      viaAgent: boolean;
    }
  | {
      kind: 'task_updated';
      workspaceId: string;
      projectId: string;
      visibility: ProjectVisibility;
      taskId: string;
      taskKey: string;
      taskTitle: string;
      actorId: string;
      viaAgent: boolean;
      excludeUserIds?: string[];
    };

type NotificationRow = {
  id: string;
  workspaceId: string;
  userId: string;
  type: string;
  title: string;
  body: string | null;
  taskKey: string | null;
  actorId: string | null;
  viaAgent: boolean;
  readAt: Date | null;
  createdAt: Date;
  actor?: {name: string} | null;
};

type MentionableMember = {
  userId: string;
  name: string;
  email: string;
};

const MENTION_REGEX = /(?:^|[^\w.])@([a-zA-Z0-9][a-zA-Z0-9._+-]*(?:@[a-zA-Z0-9.-]+)?)/g;

function toNotificationDto(row: NotificationRow): Notification {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    type: row.type as NotificationType,
    title: row.title,
    body: row.body,
    taskKey: row.taskKey,
    actorId: row.actorId,
    actorName: row.actor?.name ?? null,
    viaAgent: row.viaAgent,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function extractMentionHandles(text: string): Set<string> {
  const handles = new Set<string>();
  for (const match of text.matchAll(MENTION_REGEX)) {
    const raw = match[1]?.replace(/[.,;:!?-]+$/, '').toLowerCase();
    if (raw) handles.add(raw);
  }
  return handles;
}

export function resolveMentionedUserIds(text: string, members: MentionableMember[]): string[] {
  const handles = extractMentionHandles(text);
  if (handles.size === 0) return [];
  const matched: string[] = [];
  for (const member of members) {
    const emailLower = member.email.trim().toLowerCase();
    const emailLocal = emailLower.split('@')[0] ?? '';
    const trimmedName = member.name.trim().toLowerCase();
    const nameDot = trimmedName.replace(/\s+/g, '.');
    const nameCompact = trimmedName.replace(/\s+/g, '');
    const nameUnderscore = trimmedName.replace(/\s+/g, '_');
    const aliases = [emailLower, emailLocal, nameDot, nameCompact, nameUnderscore].filter(Boolean);
    if (aliases.some((alias) => handles.has(alias))) {
      matched.push(member.userId);
    }
  }
  return matched;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  async listNotifications(
    workspaceId: string,
    userId: string,
    query: NotificationsQuery,
  ): Promise<NotificationList> {
    const limit = query.limit ?? 50;
    const [rows, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          workspaceId,
          userId,
          ...(query.unreadOnly ? {readAt: null} : {}),
        },
        orderBy: [{createdAt: 'desc'}, {id: 'desc'}],
        take: limit,
        include: {actor: {select: {name: true}}},
      }),
      this.prisma.notification.count({
        where: {workspaceId, userId, readAt: null},
      }),
    ]);
    return {
      notifications: rows.map(toNotificationDto),
      unreadCount,
    };
  }

  async markRead(workspaceId: string, userId: string, id: string): Promise<Notification> {
    if (!id || id.includes('\0')) {
      throw new NotFoundException({code: 'notification_not_found'} satisfies ApiErrorBody);
    }
    const existing = await this.prisma.notification.findFirst({
      where: {id, workspaceId, userId},
      include: {actor: {select: {name: true}}},
    });
    if (!existing) {
      throw new NotFoundException({code: 'notification_not_found'} satisfies ApiErrorBody);
    }
    if (existing.readAt) {
      return toNotificationDto(existing);
    }
    const updated = await this.prisma.notification.update({
      where: {id: existing.id},
      data: {readAt: new Date()},
      include: {actor: {select: {name: true}}},
    });
    return toNotificationDto(updated);
  }

  async markAllRead(workspaceId: string, userId: string): Promise<ReadAllNotificationsResponse> {
    await this.prisma.notification.updateMany({
      where: {workspaceId, userId, readAt: null},
      data: {readAt: new Date()},
    });
    return {unreadCount: 0};
  }

  private async filterAuthorizedRecipients(
    workspaceId: string,
    projectId: string,
    visibility: ProjectVisibility,
    candidateIds: Iterable<string>,
    actorId: string,
  ): Promise<Set<string>> {
    const candidates = [...new Set(candidateIds)].filter((uid) => uid && uid !== actorId);
    if (candidates.length === 0) return new Set();

    const memberships = await this.prisma.workspaceMember.findMany({
      where: {workspaceId, userId: {in: candidates}},
      select: {userId: true, role: true},
    });
    if (memberships.length === 0) return new Set();

    if (visibility === 'workspace') {
      return new Set(memberships.map((m) => m.userId));
    }

    // D-13: private project notifications are restricted to Workspace Owners and ProjectMembers.
    const projectMembers = await this.prisma.projectMember.findMany({
      where: {projectId, userId: {in: memberships.map((m) => m.userId)}},
      select: {userId: true},
    });
    const projectMemberSet = new Set(projectMembers.map((pm) => pm.userId));
    const authorized = new Set<string>();
    for (const m of memberships) {
      if (m.role === 'owner' || projectMemberSet.has(m.userId)) {
        authorized.add(m.userId);
      }
    }
    return authorized;
  }

  private async createAndEmit(
    workspaceId: string,
    items: Array<{
      userId: string;
      type: NotificationType;
      title: string;
      body: string | null;
      taskKey: string | null;
      actorId: string;
      viaAgent: boolean;
    }>,
  ): Promise<void> {
    if (items.length === 0) return;
    const created = await Promise.all(
      items.map((item) =>
        this.prisma.notification.create({
          data: {
            workspaceId,
            userId: item.userId,
            type: item.type,
            title: item.title,
            body: item.body,
            taskKey: item.taskKey,
            actorId: item.actorId,
            viaAgent: item.viaAgent,
          },
          include: {actor: {select: {name: true}}},
        }),
      ),
    );
    for (const row of created) {
      const dto = toNotificationDto(row);
      this.realtime?.emitToUsers([row.userId], 'notification:created', dto, workspaceId);
    }
  }

  async notifyForTaskEvent(event: TaskNotificationEvent): Promise<void> {
    if (event.kind === 'assigned') {
      const authorized = await this.filterAuthorizedRecipients(
        event.workspaceId,
        event.projectId,
        event.visibility,
        [event.assigneeId],
        event.actorId,
      );
      if (authorized.size === 0) return;
      const type: NotificationType = event.viaAgent ? 'agent_action' : 'assigned';
      const title = event.viaAgent ? `Agent assigned ${event.taskKey} to you` : `Assigned to ${event.taskKey}`;
      await this.createAndEmit(
        event.workspaceId,
        [...authorized].map((userId) => ({
          userId,
          type,
          title,
          body: event.taskTitle,
          taskKey: event.taskKey,
          actorId: event.actorId,
          viaAgent: event.viaAgent,
        })),
      );
      return;
    }

    if (event.kind === 'commented') {
      const [members, watchers] = await Promise.all([
        this.prisma.workspaceMember.findMany({
          where: {workspaceId: event.workspaceId},
          select: {userId: true, user: {select: {name: true, email: true}}},
        }),
        this.prisma.taskWatcher.findMany({
          where: {taskId: event.taskId},
          select: {userId: true},
        }),
      ]);

      const mentionedIds = new Set(
        resolveMentionedUserIds(
          event.commentBody,
          members.map((m) => ({userId: m.userId, name: m.user.name, email: m.user.email})),
        ),
      );
      const watcherIds = watchers.map((w) => w.userId);
      const authorized = await this.filterAuthorizedRecipients(
        event.workspaceId,
        event.projectId,
        event.visibility,
        [...mentionedIds, ...watcherIds],
        event.actorId,
      );
      if (authorized.size === 0) return;

      const snippet = event.commentBody.slice(0, 200);
      const items: Array<{
        userId: string;
        type: NotificationType;
        title: string;
        body: string | null;
        taskKey: string | null;
        actorId: string;
        viaAgent: boolean;
      }> = [];

      for (const userId of authorized) {
        if (mentionedIds.has(userId)) {
          items.push({
            userId,
            type: 'mentioned',
            title: `Mentioned you on ${event.taskKey}`,
            body: snippet,
            taskKey: event.taskKey,
            actorId: event.actorId,
            viaAgent: event.viaAgent,
          });
        } else {
          items.push({
            userId,
            type: event.viaAgent ? 'agent_action' : 'commented',
            title: event.viaAgent ? `Agent commented on ${event.taskKey}` : `New comment on ${event.taskKey}`,
            body: snippet,
            taskKey: event.taskKey,
            actorId: event.actorId,
            viaAgent: event.viaAgent,
          });
        }
      }
      await this.createAndEmit(event.workspaceId, items);
      return;
    }

    // kind === 'task_updated'
    const watchers = await this.prisma.taskWatcher.findMany({
      where: {taskId: event.taskId},
      select: {userId: true},
    });
    const excluded = new Set(event.excludeUserIds ?? []);
    const candidates = watchers.map((w) => w.userId).filter((uid) => !excluded.has(uid));
    const authorized = await this.filterAuthorizedRecipients(
      event.workspaceId,
      event.projectId,
      event.visibility,
      candidates,
      event.actorId,
    );
    if (authorized.size === 0) return;

    const type: NotificationType = event.viaAgent ? 'agent_action' : 'task_updated';
    const title = event.viaAgent ? `Agent updated ${event.taskKey}` : `Updated ${event.taskKey}`;
    await this.createAndEmit(
      event.workspaceId,
      [...authorized].map((userId) => ({
        userId,
        type,
        title,
        body: event.taskTitle,
        taskKey: event.taskKey,
        actorId: event.actorId,
        viaAgent: event.viaAgent,
      })),
    );
  }
}
