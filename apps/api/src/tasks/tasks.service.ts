import {BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional} from '@nestjs/common';
import {
  canDeleteTask,
  canManageComment,
  decodeTaskCursor,
  encodeTaskCursor,
  type ApiErrorBody,
  type BulkUpdateTasksRequest,
  type CreateTaskRequest,
  type Task,
  type TaskActivity,
  type TaskAttachment,
  type TaskComment,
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
import {PrismaService} from '../prisma/prisma.service';
import {RealtimeGateway} from '../realtime/realtime.gateway';

type TaskWithStatus = {
  id: string;
  key: string;
  projectId: string;
  parentId: string | null;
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

export function toTaskDto(row: TaskWithStatus, rollup?: SubtaskRollup): Task {
  return {
    id: row.id,
    key: row.key,
    projectId: row.projectId,
    parentId: row.parentId,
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

  async createTask(workspaceId: string, actorId: string, body: CreateTaskRequest, viaAgent = false): Promise<Task> {
    const {created, parentKey} = await this.prisma.$transaction(async (tx) => {
      const assigneeId = body.assigneeId ?? null;
      await this.assertAssignee(tx, workspaceId, assigneeId);

      const updated = await tx.$queryRaw<{id: string; key: string; seq: number}[]>`
        UPDATE "Project"
        SET "nextTaskSeq" = "nextTaskSeq" + 1
        WHERE id = ${body.projectId} AND "workspaceId" = ${workspaceId}
        RETURNING id, key, ("nextTaskSeq" - 1) AS seq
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

      return {created: toTaskDto(task), parentKey: parentTaskKey};
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:created', created);
    if (parentKey) {
      this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key: parentKey});
    }
    return created;
  }

  async listTasks(workspaceId: string, userId: string, query: TaskListQuery): Promise<TaskList> {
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

    const where: Prisma.TaskWhereInput = {
      project: {
        workspaceId,
        ...(query.project ? {key: query.project} : {}),
      },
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
      const rollups = await this.getSubtaskRollups(
        this.prisma,
        rows.map((r) => r.id),
      );
      return {tasks: rows.map((r) => toTaskDto(r, rollups.get(r.id)))};
    }

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const rollups = await this.getSubtaskRollups(
      this.prisma,
      pageRows.map((r) => r.id),
    );
    const tasks = pageRows.map((r) => toTaskDto(r, rollups.get(r.id)));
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
    body: BulkUpdateTasksRequest,
    viaAgent = false,
  ): Promise<TaskList> {
    const uniqueIds = [...new Set(body.taskIds)];
    const sortedIds = [...uniqueIds].sort();
    const {result, parentKeys} = await this.prisma.$transaction(async (tx) => {
      await this.assertAssignee(tx, workspaceId, body.assigneeId);

      // Lock rows in deterministic order to avoid deadlocks and duplicate activity on concurrent writes.
      await tx.$queryRaw`
        SELECT id FROM "Task"
        WHERE id IN (${Prisma.join(sortedIds)})
        ORDER BY id
        FOR UPDATE
      `;

      const existing = await tx.task.findMany({
        where: {id: {in: uniqueIds}, project: {workspaceId}},
        include: {
          status: {select: {id: true, slug: true, name: true, category: true}},
          project: {include: {statuses: {select: {id: true, slug: true, name: true, category: true}}}},
        },
      });
      if (existing.length !== uniqueIds.length) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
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
      const finalRowsById = new Map<string, TaskWithStatus>();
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
        if (statusChanged && saved.parentId) {
          changedParentIds.add(saved.parentId);
        }
        finalRowsById.set(t.id, saved);
      }

      const rollups = await this.getSubtaskRollups(tx, uniqueIds);
      const affectedParents =
        changedParentIds.size > 0
          ? await tx.task.findMany({where: {id: {in: [...changedParentIds]}}, select: {key: true}})
          : [];

      return {
        result: {tasks: uniqueIds.map((id) => toTaskDto(finalRowsById.get(id)!, rollups.get(id)))},
        parentKeys: affectedParents.map((p) => p.key),
      };
    });
    for (const task of result.tasks) {
      this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', task);
    }
    for (const parentKey of parentKeys) {
      this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key: parentKey});
    }
    return result;
  }

  async getTaskDetail(workspaceId: string, key: string): Promise<TaskDetail> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const task = await this.prisma.task.findFirst({
      where: {key, project: {workspaceId}},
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

    return {
      task: toTaskDto(task, {total: task.subtasks.length, done: subtaskDoneCount}),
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
      subtasks: task.subtasks.map((s) => toTaskDto(s)),
    };
  }

  async updateTask(
    workspaceId: string,
    key: string,
    actorId: string,
    body: UpdateTaskRequest,
    viaAgent = false,
  ): Promise<Task> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {result, parentKey} = await this.prisma.$transaction(async (tx) => {
      await this.assertAssignee(tx, workspaceId, body.assigneeId);

      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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

      const statusChanged = nextStatusId !== task.statusId;
      const assigneeChanged = body.assigneeId !== undefined && body.assigneeId !== task.assigneeId;

      const updated = await tx.task.update({
        where: {id: task.id},
        data: {
          ...(body.title !== undefined ? {title: body.title} : {}),
          ...(body.description !== undefined ? {description: body.description} : {}),
          ...(body.priority !== undefined ? {priority: body.priority} : {}),
          ...(body.dueDate !== undefined ? {dueDate: body.dueDate} : {}),
          ...(body.estimate !== undefined ? {estimate: body.estimate} : {}),
          ...(body.labels !== undefined ? {labels: body.labels} : {}),
          ...(statusChanged ? {statusId: nextStatusId} : {}),
          ...(assigneeChanged ? {assigneeId: body.assigneeId} : {}),
        },
        include: {status: {select: {slug: true, name: true, category: true}}},
      });

      await this.recordMutationActivity(tx, task.id, actorId, statusChanged, assigneeChanged, viaAgent);
      if (assigneeChanged && body.assigneeId) {
        await this.addWatchers(tx, task.id, [body.assigneeId]);
      }
      const rollups = await this.getSubtaskRollups(tx, [updated.id]);
      let parentTaskKey: string | null = null;
      if (statusChanged && updated.parentId) {
        const parent = await tx.task.findUnique({where: {id: updated.parentId}, select: {key: true}});
        parentTaskKey = parent?.key ?? null;
      }
      return {result: toTaskDto(updated, rollups.get(updated.id)), parentKey: parentTaskKey};
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', result);
    if (parentKey) {
      this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key: parentKey});
    }
    return result;
  }

  async addComment(
    workspaceId: string,
    key: string,
    actorId: string,
    bodyText: string,
    viaAgent = false,
  ): Promise<TaskComment> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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
        id: comment.id,
        taskId: comment.taskId,
        authorId: comment.authorId,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
        updatedAt: comment.updatedAt ? comment.updatedAt.toISOString() : null,
      };
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:commented', created);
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
    const updated = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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
        id: saved.id,
        taskId: saved.taskId,
        authorId: saved.authorId,
        body: saved.body,
        createdAt: saved.createdAt.toISOString(),
        updatedAt: saved.updatedAt ? saved.updatedAt.toISOString() : null,
      };
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key});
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
    await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key});
  }

  async deleteTask(workspaceId: string, key: string, actorId: string, role: WorkspaceRole): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const {objectKeys, parentKey} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; creatorId: string; parentId: string | null}[]>`
        SELECT t.id, t."creatorId", t."parentId"
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      if (!canDeleteTask(role, actorId, task.creatorId)) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      let parentTaskKey: string | null = null;
      if (task.parentId) {
        const parent = await tx.task.findUnique({where: {id: task.parentId}, select: {key: true}});
        parentTaskKey = parent?.key ?? null;
      }
      const attachments = await tx.taskAttachment.findMany({
        where: {taskId: task.id},
        select: {objectKey: true},
      });
      await tx.task.delete({where: {id: task.id}});
      return {objectKeys: attachments.map((a) => a.objectKey), parentKey: parentTaskKey};
    });

    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:deleted', {key});
    if (parentKey) {
      this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key: parentKey});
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

  async watchTask(workspaceId: string, key: string, actorId: string): Promise<TaskWatchersResponse> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const result = await this.prisma.$transaction(async (tx) => {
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
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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
      return {watcherIds: watchers.map((w) => w.userId)};
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key});
    return result;
  }

  async unwatchTask(workspaceId: string, key: string, actorId: string): Promise<TaskWatchersResponse> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT t.id
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${workspaceId}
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
      return {watcherIds: watchers.map((w) => w.userId)};
    });
    this.realtime?.emitWorkspaceEvent(workspaceId, 'task:updated', {key});
    return result;
  }
}
