import {BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, Optional} from '@nestjs/common';
import {
  canDeleteTask,
  canManageComment,
  decodeTaskCursor,
  encodeTaskCursor,
  type ApiErrorBody,
  type BulkUpdateTasksRequest,
  type CreateTaskDependencyRequest,
  type CreateTaskRequest,
  type ProjectVisibility,
  type Task,
  type TaskActivity,
  type TaskAttachment,
  type TaskComment,
  type TaskDependencies,
  type TaskDependencyItem,
  type TaskDetail,
  type TaskList,
  type TaskListQuery,
  type TaskPriority,
  type TaskStatusCategory,
  type TaskWatchersResponse,
  type UpdateTaskRequest,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {StorageService} from '../files/storage';
import {NotificationsService} from '../notifications/notifications.service';
import {PrismaService} from '../prisma/prisma.service';
import {accessibleProjectSql, accessibleProjectWhere, hasProjectAccess} from '../projects/project-access';
import {RealtimeGateway} from '../realtime/realtime.gateway';

type TaskWithStatus = {
  id: string;
  key: string;
  projectId: string;
  parentId: string | null;
  cycleId?: string | null;
  title: string;
  description: string;
  priority: string;
  assigneeId: string | null;
  dueDate: string | null;
  estimate: number | null;
  labels: string[];
  creatorId: string;
  createdAt: Date;
  updatedAt: Date;
  status: {slug: string; name: string; category: string};
};

type SubtaskRollup = {total: number; done: number};

export function toTaskDto(row: TaskWithStatus, rollup?: SubtaskRollup, blockedByCount?: number): Task {
  return {
    id: row.id,
    key: row.key,
    projectId: row.projectId,
    parentId: row.parentId,
    cycleId: row.cycleId ?? null,
    title: row.title,
    description: row.description,
    status: {
      id: row.status.slug,
      name: row.status.name,
      category: row.status.category as TaskStatusCategory,
    },
    priority: row.priority as TaskPriority,
    assigneeId: row.assigneeId,
    dueDate: row.dueDate,
    estimate: row.estimate ?? null,
    labels: row.labels,
    subtaskCount: rollup?.total ?? 0,
    subtaskDoneCount: rollup?.done ?? 0,
    blockedByCount: blockedByCount ?? 0,
    creatorId: row.creatorId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly storage?: StorageService,
    @Optional() private readonly realtime?: RealtimeGateway,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  private async assertAssignee(tx: Prisma.TransactionClient, workspaceId: string, assigneeId: string | null | undefined) {
    if (assigneeId === undefined || assigneeId === null) return;
    if (!assigneeId) {
      throw new BadRequestException({code: 'invalid_assignee'} satisfies ApiErrorBody);
    }
    // Share-lock Workspace so concurrent removeMember (Workspace FOR UPDATE) cannot leave a removed user assigned.
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
    const member = await tx.workspaceMember.findUnique({
      where: {workspaceId_userId: {workspaceId, userId: assigneeId}},
      select: {id: true},
    });
    if (!member) {
      throw new BadRequestException({code: 'invalid_assignee'} satisfies ApiErrorBody);
    }
  }

  private async assertCycle(tx: Prisma.TransactionClient, projectId: string, cycleId: string | null | undefined) {
    if (cycleId === undefined || cycleId === null) return;
    if (!cycleId || cycleId.includes('\0')) {
      throw new BadRequestException({code: 'invalid_cycle'} satisfies ApiErrorBody);
    }
    // FOR KEY SHARE blocks a concurrent deleteCycle until this transaction ends (no FK 500).
    const cycle = await tx.$queryRaw<{id: string}[]>`
      SELECT id FROM "Cycle" WHERE id = ${cycleId} AND "projectId" = ${projectId} FOR KEY SHARE
    `;
    if (cycle.length === 0) {
      throw new BadRequestException({code: 'invalid_cycle'} satisfies ApiErrorBody);
    }
  }

  private async addWatchers(tx: Prisma.TransactionClient, taskId: string, userIds: (string | null | undefined)[]) {
    const unique = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
    if (unique.length === 0) return;
    await tx.taskWatcher.createMany({
      data: unique.map((userId) => ({taskId, userId})),
      skipDuplicates: true,
    });
  }

  private async recordMutationActivity(
    tx: Prisma.TransactionClient,
    taskId: string,
    actorId: string,
    statusChanged: boolean,
    assigneeChanged: boolean,
    viaAgent: boolean,
  ) {
    if (statusChanged) {
      await tx.taskActivity.create({data: {taskId, actorId, type: 'status_changed', viaAgent}});
    }
    if (assigneeChanged) {
      await tx.taskActivity.create({data: {taskId, actorId, type: 'assigned', viaAgent}});
    }
  }

  private async getSubtaskRollups(
    client: PrismaService | Prisma.TransactionClient,
    taskIds: string[],
  ): Promise<Map<string, SubtaskRollup>> {
    const map = new Map<string, SubtaskRollup>();
    if (taskIds.length === 0) return map;
    const rows = await client.$queryRaw<{parentId: string; total: number; done: number}[]>`
      SELECT
        t."parentId" AS "parentId",
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE s.category = 'done')::int AS done
      FROM "Task" t
      JOIN "TaskStatus" s ON s.id = t."statusId"
      WHERE t."parentId" IN (${Prisma.join(taskIds)})
      GROUP BY t."parentId"
    `;
    for (const row of rows) {
      map.set(row.parentId, {total: row.total, done: row.done});
    }
    return map;
  }

  private async getBlockedByCounts(
    client: PrismaService | Prisma.TransactionClient,
    taskIds: string[],
    userId: string,
    role: WorkspaceRole,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (taskIds.length === 0) return map;
    const rows = await client.$queryRaw<{targetTaskId: string; count: number}[]>`
      SELECT
        d."targetTaskId" AS "targetTaskId",
        COUNT(*)::int AS count
      FROM "TaskDependency" d
      JOIN "Task" src ON src.id = d."sourceTaskId"
      JOIN "Project" p ON p.id = src."projectId"
      JOIN "TaskStatus" s ON s.id = src."statusId"
      WHERE d.type = 'blocks'
        AND d."targetTaskId" IN (${Prisma.join(taskIds)})
        AND s.category <> 'done'
        AND ${accessibleProjectSql(userId, role, 'p')}
      GROUP BY d."targetTaskId"
    `;
    for (const row of rows) {
      map.set(row.targetTaskId, row.count);
    }
    return map;
  }

  private async getTaskDependencies(
    client: PrismaService | Prisma.TransactionClient,
    taskId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<TaskDependencies> {
    const linkedSelect = {
      id: true,
      key: true,
      title: true,
      status: {select: {slug: true, name: true, category: true}},
      project: {select: {visibility: true, members: {where: {userId}, select: {userId: true}}}},
    };
    const rows = await client.taskDependency.findMany({
      where: {OR: [{sourceTaskId: taskId}, {targetTaskId: taskId}]},
      orderBy: [{createdAt: 'asc'}, {id: 'asc'}],
      include: {
        sourceTask: {select: linkedSelect},
        targetTask: {select: linkedSelect},
      },
    });
    const canSee = (linked: {project: {visibility: string; members: {userId: string}[]}}) =>
      hasProjectAccess(linked.project.visibility, role, linked.project.members.length > 0);
    const toItem = (
      depId: string,
      linked: {id: string; key: string; title: string; status: {slug: string; name: string; category: string}},
    ): TaskDependencyItem => ({
      id: depId,
      taskId: linked.id,
      key: linked.key,
      title: linked.title,
      status: {
        id: linked.status.slug,
        name: linked.status.name,
        category: linked.status.category as TaskStatusCategory,
      },
    });
    const blocks: TaskDependencyItem[] = [];
    const blockedBy: TaskDependencyItem[] = [];
    const relatesTo: TaskDependencyItem[] = [];
    for (const row of rows) {
      if (row.type === 'blocks') {
        if (row.sourceTaskId === taskId) {
          if (canSee(row.targetTask)) blocks.push(toItem(row.id, row.targetTask));
        } else if (canSee(row.sourceTask)) {
          blockedBy.push(toItem(row.id, row.sourceTask));
        }
      } else if (row.type === 'relates_to') {
        const linked = row.sourceTaskId === taskId ? row.targetTask : row.sourceTask;
        if (canSee(linked)) relatesTo.push(toItem(row.id, linked));
      }
    }
    return {blocks, blockedBy, relatesTo};
  }

  async createTask(
    workspaceId: string,
    actorId: string,
    role: WorkspaceRole,
    body: CreateTaskRequest,
    viaAgent = false,
  ): Promise<Task> {
    const {created, parentKey, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const assigneeId = body.assigneeId ?? null;
      await this.assertAssignee(tx, workspaceId, assigneeId);

      const updated = await tx.$queryRaw<{id: string; key: string; visibility: string; seq: number}[]>`
        UPDATE "Project" AS p
        SET "nextTaskSeq" = p."nextTaskSeq" + 1
        WHERE p.id = ${body.projectId} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        RETURNING p.id, p.key, p.visibility, (p."nextTaskSeq" - 1) AS seq
      `;
      const proj = updated[0];
      if (!proj) {
        throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
      }

      const parentId = body.parentId ?? null;
      let parentTaskKey: string | null = null;
      if (parentId !== null) {
        // Lock parent Task FOR UPDATE (global order: Workspace -> Project -> Task) to enforce D-14 1-level depth atomically.
        const lockedParent = await tx.$queryRaw<{id: string; key: string; projectId: string; parentId: string | null}[]>`
          SELECT id, key, "projectId", "parentId"
          FROM "Task"
          WHERE id = ${parentId}
          FOR UPDATE
        `;
        const parent = lockedParent[0];
        if (!parent || parent.projectId !== proj.id || parent.parentId !== null) {
          throw new BadRequestException({code: 'invalid_parent'} satisfies ApiErrorBody);
        }
        parentTaskKey = parent.key;
      }

      const cycleId = body.cycleId ?? null;
      await this.assertCycle(tx, proj.id, cycleId);

      const statuses = await tx.taskStatus.findMany({
        where: {projectId: proj.id},
        orderBy: {position: 'asc'},
      });
      const initialStatus = statuses.find((s) => s.category === 'unstarted') ?? statuses[0];
      if (!initialStatus) {
        throw new BadRequestException({code: 'invalid_status'} satisfies ApiErrorBody);
      }

      const task = await tx.task.create({
        data: {
          projectId: proj.id,
          parentId,
          cycleId,
          key: `${proj.key}-${proj.seq}`,
          title: body.title,
          description: '',
          statusId: initialStatus.id,
          priority: body.priority ?? 'none',
          assigneeId,
          estimate: body.estimate ?? null,
          creatorId: actorId,
        },
        include: {status: {select: {slug: true, name: true, category: true}}},
      });

      await tx.taskActivity.create({
        data: {taskId: task.id, actorId, type: 'created', viaAgent},
      });

      await this.addWatchers(tx, task.id, [actorId, assigneeId]);

      return {
        created: toTaskDto(task),
        parentKey: parentTaskKey,
        projectId: proj.id,
        visibility: proj.visibility as ProjectVisibility,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:created', created);
    if (parentKey) {
      await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', {key: parentKey});
    }
    if (created.assigneeId) {
      await this.notifications?.notifyForTaskEvent({
        kind: 'assigned',
        workspaceId,
        projectId,
        visibility,
        taskKey: created.key,
        taskTitle: created.title,
        assigneeId: created.assigneeId,
        actorId,
        viaAgent,
      });
    }
    return created;
  }

  async listTasks(workspaceId: string, userId: string, role: WorkspaceRole, query: TaskListQuery): Promise<TaskList> {
    const sortMode = query.sort === 'due' ? 'due' : 'default';
    const andFilters: Prisma.TaskWhereInput[] = [];

    if (query.search) {
      andFilters.push({
        OR: [
          {title: {contains: query.search, mode: 'insensitive'}},
          {key: {contains: query.search, mode: 'insensitive'}},
        ],
      });
    }

    if (query.cursor !== undefined) {
      const decoded = decodeTaskCursor(query.cursor, sortMode);
      if (!decoded) {
        throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
      }
      if (decoded.sort === 'default') {
        const cursorDate = new Date(decoded.v);
        andFilters.push({
          OR: [{createdAt: {lt: cursorDate}}, {createdAt: cursorDate, id: {lt: decoded.id}}],
        });
      } else if (decoded.v === null) {
        andFilters.push({dueDate: null, id: {gt: decoded.id}});
      } else {
        andFilters.push({
          OR: [{dueDate: {gt: decoded.v}}, {dueDate: decoded.v, id: {gt: decoded.id}}, {dueDate: null}],
        });
      }
    }

    if (query.cycle?.includes('\0')) {
      return {tasks: [], ...(query.limit !== undefined ? {nextCursor: null} : {})};
    }

    const where: Prisma.TaskWhereInput = {
      project: {
        ...accessibleProjectWhere(workspaceId, userId, role),
        ...(query.project ? {key: query.project} : {}),
      },
      ...(query.cycle ? {cycleId: query.cycle} : {}),
      ...(query.assignee ? {assigneeId: query.assignee === 'me' ? userId : query.assignee} : {}),
      ...(query.status === 'open' ? {status: {category: {notIn: ['done', 'canceled']}}} : {}),
      ...(query.priority ? {priority: query.priority} : {}),
      ...(query.label ? {labels: {has: query.label}} : {}),
      ...(andFilters.length > 0 ? {AND: andFilters} : {}),
    };

    const orderBy: Prisma.TaskOrderByWithRelationInput[] =
      sortMode === 'due' ? [{dueDate: {sort: 'asc', nulls: 'last'}}, {id: 'asc'}] : [{createdAt: 'desc'}, {id: 'desc'}];

    const rows = await this.prisma.task.findMany({
      where,
      include: {status: {select: {slug: true, name: true, category: true}}},
      orderBy,
      ...(query.limit !== undefined ? {take: query.limit + 1} : {}),
    });

    if (query.limit === undefined) {
      const ids = rows.map((r) => r.id);
      const [rollups, blockedByCounts] = await Promise.all([
        this.getSubtaskRollups(this.prisma, ids),
        this.getBlockedByCounts(this.prisma, ids, userId, role),
      ]);
      return {tasks: rows.map((r) => toTaskDto(r, rollups.get(r.id), blockedByCounts.get(r.id)))};
    }

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const pageIds = pageRows.map((r) => r.id);
    const [rollups, blockedByCounts] = await Promise.all([
      this.getSubtaskRollups(this.prisma, pageIds),
      this.getBlockedByCounts(this.prisma, pageIds, userId, role),
    ]);
    const tasks = pageRows.map((r) => toTaskDto(r, rollups.get(r.id), blockedByCounts.get(r.id)));
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeTaskCursor(
            sortMode === 'due'
              ? {sort: 'due', v: last.dueDate, id: last.id}
              : {sort: 'default', v: last.createdAt.toISOString(), id: last.id},
          )
        : null;
    return {tasks, nextCursor};
  }

  async bulkUpdate(
    workspaceId: string,
    actorId: string,
    role: WorkspaceRole,
    body: BulkUpdateTasksRequest,
    viaAgent = false,
  ): Promise<TaskList> {
    const uniqueIds = [...new Set(body.taskIds)];
    const sortedIds = [...uniqueIds].sort();
    const {result, visibilityByProjectId, extraUpdated, notificationTargets} = await this.prisma.$transaction(async (tx) => {
      await this.assertAssignee(tx, workspaceId, body.assigneeId);

      // Lock rows in deterministic order to avoid deadlocks and duplicate activity on concurrent writes.
      await tx.$queryRaw`
        SELECT id FROM "Task"
        WHERE id IN (${Prisma.join(sortedIds)})
        ORDER BY id
        FOR UPDATE
      `;

      const existing = await tx.task.findMany({
        where: {id: {in: uniqueIds}, project: accessibleProjectWhere(workspaceId, actorId, role)},
        include: {
          status: {select: {id: true, slug: true, name: true, category: true}},
          project: {include: {statuses: {select: {id: true, slug: true, name: true, category: true}}}},
        },
      });
      if (existing.length !== uniqueIds.length) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }

      const visibilityMap = new Map<string, ProjectVisibility>();
      for (const t of existing) {
        visibilityMap.set(t.projectId, t.project.visibility as ProjectVisibility);
      }

      const targetStatusByTask = new Map<string, {id: string; slug: string; name: string; category: string}>();
      if (body.statusId !== undefined) {
        for (const t of existing) {
          const match = t.project.statuses.find((s) => s.slug === body.statusId || s.id === body.statusId);
          if (!match) {
            throw new BadRequestException({code: 'invalid_status'} satisfies ApiErrorBody);
          }
          targetStatusByTask.set(t.id, match);
        }
      }

      const changedParentIds = new Set<string>();
      const statusChangedIds = new Set<string>();
      const finalRowsById = new Map<string, TaskWithStatus>();
      const notifTargets: Array<{
        taskId: string;
        taskKey: string;
        taskTitle: string;
        projectId: string;
        visibility: ProjectVisibility;
        statusChanged: boolean;
        assigneeChanged: boolean;
        newAssigneeId: string | null;
      }> = [];
      for (const t of existing) {
        const nextStatus = targetStatusByTask.get(t.id);
        const statusChanged = nextStatus !== undefined && nextStatus.id !== t.statusId;
        const assigneeChanged = body.assigneeId !== undefined && body.assigneeId !== t.assigneeId;

        if (!statusChanged && !assigneeChanged) {
          finalRowsById.set(t.id, t);
          continue;
        }

        const saved = await tx.task.update({
          where: {id: t.id},
          data: {
            ...(statusChanged && nextStatus ? {statusId: nextStatus.id} : {}),
            ...(assigneeChanged ? {assigneeId: body.assigneeId} : {}),
          },
          include: {status: {select: {slug: true, name: true, category: true}}},
        });

        await this.recordMutationActivity(tx, t.id, actorId, statusChanged, assigneeChanged, viaAgent);
        if (assigneeChanged && body.assigneeId) {
          await this.addWatchers(tx, t.id, [body.assigneeId]);
        }
        if (statusChanged) {
          statusChangedIds.add(t.id);
          if (saved.parentId) {
            changedParentIds.add(saved.parentId);
          }
        }
        notifTargets.push({
          taskId: saved.id,
          taskKey: saved.key,
          taskTitle: saved.title,
          projectId: saved.projectId,
          visibility: t.project.visibility as ProjectVisibility,
          statusChanged,
          assigneeChanged,
          newAssigneeId: saved.assigneeId,
        });
        finalRowsById.set(t.id, saved);
      }

      const [rollups, blockedByCounts] = await Promise.all([
        this.getSubtaskRollups(tx, uniqueIds),
        this.getBlockedByCounts(tx, uniqueIds, actorId, role),
      ]);
      const affectedParents =
        changedParentIds.size > 0
          ? await tx.task.findMany({
              where: {id: {in: [...changedParentIds]}},
              select: {key: true, projectId: true, project: {select: {visibility: true}}},
            })
          : [];
      const blockedTargets =
        statusChangedIds.size > 0
          ? await tx.taskDependency.findMany({
              where: {sourceTaskId: {in: [...statusChangedIds]}, type: 'blocks'},
              select: {targetTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}}},
            })
          : [];

      const updatedTasks = uniqueIds.map((id) => toTaskDto(finalRowsById.get(id)!, rollups.get(id), blockedByCounts.get(id)));
      const updatedKeys = new Set(updatedTasks.map((t) => t.key));
      const extraByKey = new Map<string, {key: string; projectId: string; visibility: ProjectVisibility}>();
      for (const p of affectedParents) {
        if (!updatedKeys.has(p.key)) {
          extraByKey.set(p.key, {key: p.key, projectId: p.projectId, visibility: p.project.visibility as ProjectVisibility});
        }
      }
      for (const b of blockedTargets) {
        if (!updatedKeys.has(b.targetTask.key)) {
          extraByKey.set(b.targetTask.key, {
            key: b.targetTask.key,
            projectId: b.targetTask.projectId,
            visibility: b.targetTask.project.visibility as ProjectVisibility,
          });
        }
      }

      return {
        result: {tasks: updatedTasks},
        visibilityByProjectId: visibilityMap,
        extraUpdated: [...extraByKey.values()],
        notificationTargets: notifTargets,
      };
    });
    for (const task of result.tasks) {
      await this.realtime?.emitProjectScopedEvent(
        workspaceId,
        task.projectId,
        visibilityByProjectId.get(task.projectId) ?? 'workspace',
        'task:updated',
        task,
      );
    }
    for (const extra of extraUpdated) {
      await this.realtime?.emitProjectScopedEvent(workspaceId, extra.projectId, extra.visibility, 'task:updated', {
        key: extra.key,
      });
    }
    for (const target of notificationTargets) {
      if (target.assigneeChanged && target.newAssigneeId) {
        await this.notifications?.notifyForTaskEvent({
          kind: 'assigned',
          workspaceId,
          projectId: target.projectId,
          visibility: target.visibility,
          taskKey: target.taskKey,
          taskTitle: target.taskTitle,
          assigneeId: target.newAssigneeId,
          actorId,
          viaAgent,
        });
      }
      if (target.statusChanged) {
        await this.notifications?.notifyForTaskEvent({
          kind: 'task_updated',
          workspaceId,
          projectId: target.projectId,
          visibility: target.visibility,
          taskId: target.taskId,
          taskKey: target.taskKey,
          taskTitle: target.taskTitle,
          actorId,
          viaAgent,
          excludeUserIds: target.assigneeChanged && target.newAssigneeId ? [target.newAssigneeId] : undefined,
        });
      }
    }
    return result;
  }

  async getTaskDetail(workspaceId: string, key: string, userId: string, role: WorkspaceRole): Promise<TaskDetail> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const task = await this.prisma.task.findFirst({
      where: {key, project: accessibleProjectWhere(workspaceId, userId, role)},
      include: {
        status: {select: {slug: true, name: true, category: true}},
        comments: {orderBy: {createdAt: 'asc'}},
        activity: {orderBy: {createdAt: 'asc'}},
        attachments: {orderBy: {createdAt: 'asc'}},
        watchers: {orderBy: {createdAt: 'asc'}, select: {userId: true}},
        subtasks: {
          orderBy: [{createdAt: 'asc'}, {id: 'asc'}],
          include: {status: {select: {slug: true, name: true, category: true}}},
        },
      },
    });
    if (!task) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }

    const attachments: TaskAttachment[] = await Promise.all(
      task.attachments.map(async (att) => ({
        id: att.id,
        taskId: att.taskId,
        filename: att.filename,
        contentType: att.contentType,
        sizeBytes: att.sizeBytes,
        uploaderId: att.uploaderId,
        downloadUrl: this.storage ? await this.storage.downloadUrl(att.objectKey) : undefined,
        createdAt: att.createdAt.toISOString(),
      })),
    );

    const subtaskDoneCount = task.subtasks.filter((s) => s.status.category === 'done').length;
    const [dependencies, subtaskBlockedCounts] = await Promise.all([
      this.getTaskDependencies(this.prisma, task.id, userId, role),
      this.getBlockedByCounts(
        this.prisma,
        task.subtasks.map((s) => s.id),
        userId,
        role,
      ),
    ]);
    const blockedByCount = dependencies.blockedBy.filter((d) => d.status.category !== 'done').length;

    return {
      task: toTaskDto(task, {total: task.subtasks.length, done: subtaskDoneCount}, blockedByCount),
      comments: task.comments.map(
        (c): TaskComment => ({
          id: c.id,
          taskId: c.taskId,
          authorId: c.authorId,
          body: c.body,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt ? c.updatedAt.toISOString() : null,
        }),
      ),
      activity: task.activity.map(
        (a): TaskActivity => ({
          id: a.id,
          taskId: a.taskId,
          actorId: a.actorId,
          type: a.type as TaskActivity['type'],
          viaAgent: a.viaAgent,
          createdAt: a.createdAt.toISOString(),
        }),
      ),
      ...(attachments.length > 0 ? {attachments} : {}),
      watcherIds: task.watchers.map((w) => w.userId),
      subtasks: task.subtasks.map((s) => toTaskDto(s, undefined, subtaskBlockedCounts.get(s.id))),
      dependencies,
    };
  }

  async updateTask(
    workspaceId: string,
    key: string,
    actorId: string,
    role: WorkspaceRole,
    body: UpdateTaskRequest,
    viaAgent = false,
  ): Promise<Task> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {result, projectId, visibility, extraUpdated, assigneeChanged, fieldsChanged} = await this.prisma.$transaction(async (tx) => {
      await this.assertAssignee(tx, workspaceId, body.assigneeId);

      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const found = locked[0];
      if (!found) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }

      const task = await tx.task.findUniqueOrThrow({
        where: {id: found.id},
        include: {project: {include: {statuses: true}}},
      });

      let nextStatusId = task.statusId;
      if (body.statusId !== undefined) {
        const match = task.project.statuses.find((s) => s.slug === body.statusId || s.id === body.statusId);
        if (!match) {
          throw new BadRequestException({code: 'invalid_status'} satisfies ApiErrorBody);
        }
        nextStatusId = match.id;
      }

      if (body.cycleId !== undefined) {
        await this.assertCycle(tx, task.projectId, body.cycleId);
      }

      const statusChanged = nextStatusId !== task.statusId;
      const assigneeDidChange = body.assigneeId !== undefined && body.assigneeId !== task.assigneeId;
      const titleChanged = body.title !== undefined && body.title !== task.title;
      const priorityChanged = body.priority !== undefined && body.priority !== task.priority;
      const dueDateChanged = body.dueDate !== undefined && body.dueDate !== task.dueDate;

      const updated = await tx.task.update({
        where: {id: task.id},
        data: {
          ...(body.title !== undefined ? {title: body.title} : {}),
          ...(body.description !== undefined ? {description: body.description} : {}),
          ...(body.priority !== undefined ? {priority: body.priority} : {}),
          ...(body.dueDate !== undefined ? {dueDate: body.dueDate} : {}),
          ...(body.estimate !== undefined ? {estimate: body.estimate} : {}),
          ...(body.cycleId !== undefined ? {cycleId: body.cycleId} : {}),
          ...(body.labels !== undefined ? {labels: body.labels} : {}),
          ...(statusChanged ? {statusId: nextStatusId} : {}),
          ...(assigneeDidChange ? {assigneeId: body.assigneeId} : {}),
        },
        include: {status: {select: {slug: true, name: true, category: true}}},
      });

      await this.recordMutationActivity(tx, task.id, actorId, statusChanged, assigneeDidChange, viaAgent);
      if (assigneeDidChange && body.assigneeId) {
        await this.addWatchers(tx, task.id, [body.assigneeId]);
      }
      const [rollups, blockedByCounts] = await Promise.all([
        this.getSubtaskRollups(tx, [updated.id]),
        this.getBlockedByCounts(tx, [updated.id], actorId, role),
      ]);
      const extraByKey = new Map<string, {key: string; projectId: string; visibility: ProjectVisibility}>();
      if (statusChanged && updated.parentId) {
        const parent = await tx.task.findUnique({
          where: {id: updated.parentId},
          select: {key: true, projectId: true, project: {select: {visibility: true}}},
        });
        if (parent) {
          extraByKey.set(parent.key, {
            key: parent.key,
            projectId: parent.projectId,
            visibility: parent.project.visibility as ProjectVisibility,
          });
        }
      }
      if (statusChanged) {
        const blockedTargets = await tx.taskDependency.findMany({
          where: {sourceTaskId: updated.id, type: 'blocks'},
          select: {targetTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}}},
        });
        for (const b of blockedTargets) {
          if (b.targetTask.key !== updated.key) {
            extraByKey.set(b.targetTask.key, {
              key: b.targetTask.key,
              projectId: b.targetTask.projectId,
              visibility: b.targetTask.project.visibility as ProjectVisibility,
            });
          }
        }
      }
      return {
        result: toTaskDto(updated, rollups.get(updated.id), blockedByCounts.get(updated.id)),
        projectId: task.projectId,
        visibility: task.project.visibility as ProjectVisibility,
        extraUpdated: [...extraByKey.values()],
        assigneeChanged: assigneeDidChange,
        fieldsChanged: statusChanged || titleChanged || priorityChanged || dueDateChanged,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', result);
    for (const extra of extraUpdated) {
      await this.realtime?.emitProjectScopedEvent(workspaceId, extra.projectId, extra.visibility, 'task:updated', {
        key: extra.key,
      });
    }
    if (assigneeChanged && result.assigneeId) {
      await this.notifications?.notifyForTaskEvent({
        kind: 'assigned',
        workspaceId,
        projectId,
        visibility,
        taskKey: result.key,
        taskTitle: result.title,
        assigneeId: result.assigneeId,
        actorId,
        viaAgent,
      });
    }
    if (fieldsChanged) {
      await this.notifications?.notifyForTaskEvent({
        kind: 'task_updated',
        workspaceId,
        projectId,
        visibility,
        taskId: result.id,
        taskKey: result.key,
        taskTitle: result.title,
        actorId,
        viaAgent,
        excludeUserIds: assigneeChanged && result.assigneeId ? [result.assigneeId] : undefined,
      });
    }
    return result;
  }

  async addComment(
    workspaceId: string,
    key: string,
    actorId: string,
    role: WorkspaceRole,
    bodyText: string,
    viaAgent = false,
  ): Promise<TaskComment> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {created, taskId, taskTitle, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; title: string; projectId: string; visibility: string}[]>`
        SELECT t.id, t.title, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      const comment = await tx.taskComment.create({
        data: {taskId: task.id, authorId: actorId, body: bodyText},
      });
      await tx.taskActivity.create({
        data: {taskId: task.id, actorId, type: 'commented', viaAgent},
      });
      await this.addWatchers(tx, task.id, [actorId]);
      return {
        created: {
          id: comment.id,
          taskId: comment.taskId,
          authorId: comment.authorId,
          body: comment.body,
          createdAt: comment.createdAt.toISOString(),
          updatedAt: comment.updatedAt ? comment.updatedAt.toISOString() : null,
        },
        taskId: task.id,
        taskTitle: task.title,
        projectId: task.projectId,
        visibility: task.visibility as ProjectVisibility,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:commented', created);
    await this.notifications?.notifyForTaskEvent({
      kind: 'commented',
      workspaceId,
      projectId,
      visibility,
      taskId,
      taskKey: key,
      taskTitle,
      commentBody: bodyText,
      actorId,
      viaAgent,
    });
    return created;
  }

  async updateComment(
    workspaceId: string,
    key: string,
    commentId: string,
    actorId: string,
    role: WorkspaceRole,
    bodyText: string,
  ): Promise<TaskComment> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    if (commentId.includes('\0')) {
      throw new NotFoundException({code: 'comment_not_found'} satisfies ApiErrorBody);
    }
    const {updated, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; projectId: string; visibility: string}[]>`
        SELECT t.id, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      const comment = await tx.taskComment.findFirst({
        where: {id: commentId, taskId: task.id},
      });
      if (!comment) {
        throw new NotFoundException({code: 'comment_not_found'} satisfies ApiErrorBody);
      }
      if (!canManageComment(role, actorId, comment.authorId)) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      const saved = await tx.taskComment.update({
        where: {id: comment.id},
        data: {body: bodyText, updatedAt: new Date()},
      });
      return {
        updated: {
          id: saved.id,
          taskId: saved.taskId,
          authorId: saved.authorId,
          body: saved.body,
          createdAt: saved.createdAt.toISOString(),
          updatedAt: saved.updatedAt ? saved.updatedAt.toISOString() : null,
        },
        projectId: task.projectId,
        visibility: task.visibility as ProjectVisibility,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', {key});
    return updated;
  }

  async deleteComment(
    workspaceId: string,
    key: string,
    commentId: string,
    actorId: string,
    role: WorkspaceRole,
  ): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    if (commentId.includes('\0')) {
      throw new NotFoundException({code: 'comment_not_found'} satisfies ApiErrorBody);
    }
    const {projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; projectId: string; visibility: string}[]>`
        SELECT t.id, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      const comment = await tx.taskComment.findFirst({
        where: {id: commentId, taskId: task.id},
      });
      if (!comment) {
        throw new NotFoundException({code: 'comment_not_found'} satisfies ApiErrorBody);
      }
      if (!canManageComment(role, actorId, comment.authorId)) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      await tx.taskComment.delete({where: {id: comment.id}});
      return {projectId: task.projectId, visibility: task.visibility as ProjectVisibility};
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', {key});
  }

  async deleteTask(workspaceId: string, key: string, actorId: string, role: WorkspaceRole): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {objectKeys, projectId, visibility, extraUpdated} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        {id: string; creatorId: string; parentId: string | null; projectId: string; visibility: string}[]
      >`
        SELECT t.id, t."creatorId", t."parentId", p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      if (!canDeleteTask(role, actorId, task.creatorId)) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      const extraByKey = new Map<string, {key: string; projectId: string; visibility: ProjectVisibility}>();
      if (task.parentId) {
        const parent = await tx.task.findUnique({
          where: {id: task.parentId},
          select: {key: true, projectId: true, project: {select: {visibility: true}}},
        });
        if (parent) {
          extraByKey.set(parent.key, {
            key: parent.key,
            projectId: parent.projectId,
            visibility: parent.project.visibility as ProjectVisibility,
          });
        }
      }
      const linkedDeps = await tx.taskDependency.findMany({
        where: {OR: [{sourceTaskId: task.id}, {targetTaskId: task.id}]},
        select: {
          sourceTaskId: true,
          sourceTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}},
          targetTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}},
        },
      });
      for (const dep of linkedDeps) {
        const other = dep.sourceTaskId === task.id ? dep.targetTask : dep.sourceTask;
        if (other.key !== key) {
          extraByKey.set(other.key, {
            key: other.key,
            projectId: other.projectId,
            visibility: other.project.visibility as ProjectVisibility,
          });
        }
      }
      const attachments = await tx.taskAttachment.findMany({
        where: {taskId: task.id},
        select: {objectKey: true},
      });
      await tx.task.delete({where: {id: task.id}});
      return {
        objectKeys: attachments.map((a) => a.objectKey),
        projectId: task.projectId,
        visibility: task.visibility as ProjectVisibility,
        extraUpdated: [...extraByKey.values()],
      };
    });

    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:deleted', {key});
    for (const extra of extraUpdated) {
      await this.realtime?.emitProjectScopedEvent(workspaceId, extra.projectId, extra.visibility, 'task:updated', {
        key: extra.key,
      });
    }

    if (this.storage && objectKeys.length > 0) {
      const storage = this.storage;
      await Promise.all(
        objectKeys.map((objectKey) =>
          storage.delete(objectKey).catch((err) => {
            this.logger.warn(`Failed to delete attachment ${objectKey}: ${err instanceof Error ? err.message : String(err)}`);
          }),
        ),
      );
    }
  }

  async addDependency(
    workspaceId: string,
    key: string,
    actorId: string,
    role: WorkspaceRole,
    body: CreateTaskDependencyRequest,
  ): Promise<TaskDependencies> {
    if (key.includes('\0') || body.targetKey.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {dependencies, source, target} = await this.prisma.$transaction(async (tx) => {
      // Lock Workspace FOR UPDATE (global order: Workspace -> Project -> Task -> Child) to serialize concurrent cycle checks.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;

      // Lock source & target Task rows in deterministic ID order so concurrent deleteTask cannot cause P2003.
      const lookupKeys = key === body.targetKey ? [key] : [key, body.targetKey];
      const matched = await tx.$queryRaw<{id: string; key: string; projectId: string; visibility: string}[]>`
        SELECT t.id, t.key, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE p."workspaceId" = ${workspaceId} AND t.key IN (${Prisma.join(lookupKeys)})
          AND ${accessibleProjectSql(actorId, role, 'p')}
        ORDER BY t.id
        FOR KEY SHARE OF t
      `;
      const src = matched.find((t) => t.key === key);
      const tgt = matched.find((t) => t.key === body.targetKey);
      if (!src || !tgt) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      if (src.id === tgt.id) {
        throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
      }

      let edgeSource: string;
      let edgeTarget: string;
      let storedType: 'blocks' | 'relates_to';
      if (body.type === 'blocks') {
        edgeSource = src.id;
        edgeTarget = tgt.id;
        storedType = 'blocks';
      } else if (body.type === 'blocked_by') {
        edgeSource = tgt.id;
        edgeTarget = src.id;
        storedType = 'blocks';
      } else {
        const [a, b] = [src.id, tgt.id].sort();
        edgeSource = a!;
        edgeTarget = b!;
        storedType = 'relates_to';
      }

      if (storedType === 'blocks') {
        const edges = await tx.taskDependency.findMany({
          where: {type: 'blocks', sourceTask: {project: {workspaceId}}},
          select: {sourceTaskId: true, targetTaskId: true},
        });
        const adj = new Map<string, string[]>();
        for (const e of edges) {
          const list = adj.get(e.sourceTaskId);
          if (list) list.push(e.targetTaskId);
          else adj.set(e.sourceTaskId, [e.targetTaskId]);
        }
        const visited = new Set<string>([edgeTarget]);
        const queue: string[] = [edgeTarget];
        for (let i = 0; i < queue.length; i++) {
          const cur = queue[i]!;
          if (cur === edgeSource) {
            throw new ConflictException({code: 'dependency_cycle'} satisfies ApiErrorBody);
          }
          const neighbors = adj.get(cur);
          if (!neighbors) continue;
          for (const next of neighbors) {
            if (!visited.has(next)) {
              visited.add(next);
              queue.push(next);
            }
          }
        }
      }

      await tx.taskDependency.upsert({
        where: {
          sourceTaskId_targetTaskId_type: {
            sourceTaskId: edgeSource,
            targetTaskId: edgeTarget,
            type: storedType,
          },
        },
        create: {sourceTaskId: edgeSource, targetTaskId: edgeTarget, type: storedType},
        update: {},
      });

      const deps = await this.getTaskDependencies(tx, src.id, actorId, role);
      return {
        dependencies: deps,
        source: {key: src.key, projectId: src.projectId, visibility: src.visibility as ProjectVisibility},
        target: {key: tgt.key, projectId: tgt.projectId, visibility: tgt.visibility as ProjectVisibility},
      };
    });

    await this.realtime?.emitProjectScopedEvent(workspaceId, source.projectId, source.visibility, 'task:updated', {
      key: source.key,
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, target.projectId, target.visibility, 'task:updated', {
      key: target.key,
    });
    return dependencies;
  }

  async deleteDependency(
    workspaceId: string,
    key: string,
    depId: string,
    actorId: string,
    role: WorkspaceRole,
  ): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    if (depId.includes('\0')) {
      throw new NotFoundException({code: 'dependency_not_found'} satisfies ApiErrorBody);
    }
    const {source, target} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      const accessWhere = accessibleProjectWhere(workspaceId, actorId, role);
      const dep = await tx.taskDependency.findFirst({
        where: {
          id: depId,
          OR: [{sourceTaskId: task.id}, {targetTaskId: task.id}],
          sourceTask: {project: accessWhere},
          targetTask: {project: accessWhere},
        },
        select: {
          id: true,
          sourceTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}},
          targetTask: {select: {key: true, projectId: true, project: {select: {visibility: true}}}},
        },
      });
      if (!dep) {
        throw new NotFoundException({code: 'dependency_not_found'} satisfies ApiErrorBody);
      }
      const removed = await tx.taskDependency.deleteMany({where: {id: dep.id}});
      if (removed.count === 0) {
        throw new NotFoundException({code: 'dependency_not_found'} satisfies ApiErrorBody);
      }
      return {
        source: {
          key: dep.sourceTask.key,
          projectId: dep.sourceTask.projectId,
          visibility: dep.sourceTask.project.visibility as ProjectVisibility,
        },
        target: {
          key: dep.targetTask.key,
          projectId: dep.targetTask.projectId,
          visibility: dep.targetTask.project.visibility as ProjectVisibility,
        },
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, source.projectId, source.visibility, 'task:updated', {
      key: source.key,
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, target.projectId, target.visibility, 'task:updated', {
      key: target.key,
    });
  }

  async watchTask(
    workspaceId: string,
    key: string,
    actorId: string,
    role: WorkspaceRole,
  ): Promise<TaskWatchersResponse> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {result, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      // Lock Workspace FOR SHARE before Task FOR UPDATE (global order: Workspace -> Project -> Task -> Child)
      // so concurrent removeMember (Workspace FOR UPDATE) cannot leave a removed user watching the task.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const member = await tx.workspaceMember.findUnique({
        where: {workspaceId_userId: {workspaceId, userId: actorId}},
        select: {id: true},
      });
      if (!member) {
        throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
      }
      const locked = await tx.$queryRaw<{id: string; projectId: string; visibility: string}[]>`
        SELECT t.id, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      await this.addWatchers(tx, task.id, [actorId]);
      const watchers = await tx.taskWatcher.findMany({
        where: {taskId: task.id},
        orderBy: {createdAt: 'asc'},
        select: {userId: true},
      });
      return {
        result: {watcherIds: watchers.map((w) => w.userId)},
        projectId: task.projectId,
        visibility: task.visibility as ProjectVisibility,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', {key});
    return result;
  }

  async unwatchTask(
    workspaceId: string,
    key: string,
    actorId: string,
    role: WorkspaceRole,
  ): Promise<TaskWatchersResponse> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {result, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; projectId: string; visibility: string}[]>`
        SELECT t.id, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
          AND ${accessibleProjectSql(actorId, role, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      await tx.taskWatcher.deleteMany({where: {taskId: task.id, userId: actorId}});
      const watchers = await tx.taskWatcher.findMany({
        where: {taskId: task.id},
        orderBy: {createdAt: 'asc'},
        select: {userId: true},
      });
      return {
        result: {watcherIds: watchers.map((w) => w.userId)},
        projectId: task.projectId,
        visibility: task.visibility as ProjectVisibility,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, projectId, visibility, 'task:updated', {key});
    return result;
  }
}
