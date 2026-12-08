import {BadRequestException, ConflictException, Injectable, Logger, NotFoundException, Optional} from '@nestjs/common';
import {
  type ApiErrorBody,
  type CreateProjectRequest,
  type CreateProjectStatusRequest,
  DEFAULT_TASK_STATUSES,
  ProjectColor,
  type ProjectDetail,
  type ProjectList,
  type ProjectMemberList,
  type ProjectStatus,
  type ProjectStatusListResponse,
  type ProjectSummary,
  type ProjectVisibility,
  type ReorderProjectStatusesRequest,
  slugifyStatusName,
  type TaskStatus,
  type TaskStatusCategory,
  type UpdateProjectRequest,
  type UpdateProjectStatusRequest,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {StorageService} from '../files/storage';
import {PrismaService} from '../prisma/prisma.service';
import {RealtimeGateway} from '../realtime/realtime.gateway';
import {accessibleProjectSql, accessibleProjectWhere, hasProjectAccess} from './project-access';

type ProjectRow = {
  id: string;
  key: string;
  name: string;
  status: string;
  visibility: string;
  color: string;
  description: string;
  leadId: string | null;
  startDate: string | null;
  endDate: string | null;
  members: {userId: string}[];
  tasks?: {status: {category: string}}[];
};

function toProjectSummary(p: ProjectRow): ProjectSummary {
  const tasks = p.tasks ?? [];
  const counted = tasks.filter((t) => t.status.category !== 'canceled');
  const done = counted.filter((t) => t.status.category === 'done').length;
  const openTasks = tasks.filter((t) => t.status.category !== 'done' && t.status.category !== 'canceled').length;
  const progress = counted.length === 0 ? 0 : Math.round((done / counted.length) * 100);

  return {
    id: p.id,
    key: p.key,
    name: p.name,
    status: p.status as ProjectStatus,
    visibility: (p.visibility as ProjectVisibility) ?? 'workspace',
    color: p.color as ProjectColor,
    description: p.description,
    leadId: p.leadId,
    memberIds: p.members.map((m) => m.userId),
    startDate: p.startDate,
    endDate: p.endDate,
    progress,
    openTasks,
  };
}

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly storage?: StorageService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  private async verifyWorkspaceMember(
    tx: Prisma.TransactionClient,
    workspaceId: string,
    userId: string,
    errorCode: 'invalid_lead' | 'invalid_member',
  ) {
    if (!userId || userId.includes('\0')) {
      throw new BadRequestException({code: errorCode} satisfies ApiErrorBody);
    }
    const member = await tx.workspaceMember.findUnique({
      where: {workspaceId_userId: {workspaceId, userId}},
      select: {id: true},
    });
    if (!member) {
      throw new BadRequestException({code: errorCode} satisfies ApiErrorBody);
    }
  }

  private async buildProjectMemberList(
    client: PrismaService | Prisma.TransactionClient,
    workspaceId: string,
    projectId: string,
  ): Promise<ProjectMemberList> {
    const projectMembers = await client.projectMember.findMany({
      where: {projectId},
      include: {user: {select: {id: true, name: true, email: true, image: true}}},
    });
    const userIds = projectMembers.map((m) => m.userId);
    const workspaceMembers =
      userIds.length > 0
        ? await client.workspaceMember.findMany({
            where: {workspaceId, userId: {in: userIds}},
            select: {userId: true, role: true},
          })
        : [];
    const roleByUserId = new Map(workspaceMembers.map((m) => [m.userId, m.role as WorkspaceRole]));
    const members = projectMembers
      .filter((m) => roleByUserId.has(m.userId))
      .map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        avatarUrl: m.user.image ?? null,
        workspaceRole: roleByUserId.get(m.userId)!,
      }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.userId.localeCompare(b.userId));
    return {members};
  }

  async createProject(workspaceId: string, userId: string, body: CreateProjectRequest): Promise<ProjectSummary> {
    const visibility: ProjectVisibility = body.visibility ?? 'workspace';
    let created: ProjectSummary;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        // Lock workspace row so concurrent creates pick distinct unused colors.
        await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;
        const siblings = await tx.project.findMany({
          where: {workspaceId},
          select: {color: true},
        });
        const usedColors = new Set(siblings.map((p) => p.color));
        const color = ProjectColor.options.find((c) => !usedColors.has(c)) ?? 'blue';

        const project = await tx.project.create({
          data: {
            workspaceId,
            key: body.key,
            name: body.name,
            status: 'active',
            visibility,
            color,
            description: body.description ?? '',
            leadId: userId,
          },
        });
        await tx.projectMember.createMany({
          data: [{projectId: project.id, userId}],
          skipDuplicates: true,
        });
        await tx.taskStatus.createMany({
          data: DEFAULT_TASK_STATUSES.map((s, idx) => ({
            projectId: project.id,
            slug: s.id,
            name: s.name,
            category: s.category,
            position: idx,
          })),
        });

        return toProjectSummary({...project, members: [{userId}], tasks: []});
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({code: 'project_key_taken'} satisfies ApiErrorBody);
      }
      throw err;
    }
    await this.realtime?.emitProjectScopedEvent(
      workspaceId,
      created.id,
      created.visibility ?? 'workspace',
      'project:created',
      created,
    );
    return created;
  }

  async listProjects(workspaceId: string, userId: string, role: WorkspaceRole): Promise<ProjectList> {
    const rows = await this.prisma.project.findMany({
      where: accessibleProjectWhere(workspaceId, userId, role),
      include: {
        members: {select: {userId: true}},
        tasks: {select: {status: {select: {category: true}}}},
      },
      orderBy: {createdAt: 'asc'},
    });

    return {projects: rows.map(toProjectSummary)};
  }

  async getProjectDetail(workspaceId: string, key: string, userId: string, role: WorkspaceRole): Promise<ProjectDetail> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.prisma.project.findUnique({
      where: {workspaceId_key: {workspaceId, key}},
      include: {
        members: {select: {userId: true}},
        statuses: {orderBy: {position: 'asc'}},
        tasks: {select: {status: {select: {category: true}}}},
      },
    });
    if (!project || !hasProjectAccess(project.visibility, role, project.members.some((m) => m.userId === userId))) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }

    return {
      project: toProjectSummary(project),
      statuses: project.statuses.map((s) => ({
        id: s.slug,
        name: s.name,
        category: s.category as TaskStatusCategory,
      })),
    };
  }

  async updateProject(
    workspaceId: string,
    key: string,
    userId: string,
    role: WorkspaceRole,
    body: UpdateProjectRequest,
  ): Promise<ProjectSummary> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const result = await this.prisma.$transaction(async (tx) => {
      // Share-lock Workspace before Project FOR UPDATE (global order: Workspace -> Project)
      // so concurrent removeMember (Workspace FOR UPDATE) cannot race with leadId or ProjectMember writes.
      if ((body.leadId !== undefined && body.leadId !== null) || body.visibility === 'private') {
        await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      }
      const locked = await tx.$queryRaw<
        {id: string; visibility: string; leadId: string | null; startDate: string | null; endDate: string | null}[]
      >`
        SELECT p.id, p.visibility, p."leadId", p."startDate", p."endDate"
        FROM "Project" p
        WHERE p."workspaceId" = ${workspaceId} AND p.key = ${key}
          AND ${accessibleProjectSql(userId, role, 'p')}
        FOR UPDATE
      `;
      const row = locked[0];
      if (!row) {
        throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
      }
      if (body.leadId !== undefined && body.leadId !== null) {
        await this.verifyWorkspaceMember(tx, workspaceId, body.leadId, 'invalid_lead');
      }
      const nextStart = body.startDate !== undefined ? body.startDate : row.startDate;
      const nextEnd = body.endDate !== undefined ? body.endDate : row.endDate;
      if (nextStart && nextEnd && nextStart > nextEnd) {
        throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
      }

      // When transitioning to private, ensure acting user and lead are ProjectMembers so an Admin cannot lock themselves out.
      if (body.visibility === 'private' && row.visibility !== 'private') {
        const nextLeadId = body.leadId !== undefined ? body.leadId : row.leadId;
        const memberUserIds = [...new Set([userId, ...(nextLeadId ? [nextLeadId] : [])])];
        await tx.projectMember.createMany({
          data: memberUserIds.map((uid) => ({projectId: row.id, userId: uid})),
          skipDuplicates: true,
        });
      }

      const updated = await tx.project.update({
        where: {id: row.id},
        data: {
          ...(body.name !== undefined ? {name: body.name} : {}),
          ...(body.description !== undefined ? {description: body.description} : {}),
          ...(body.status !== undefined ? {status: body.status} : {}),
          ...(body.visibility !== undefined ? {visibility: body.visibility} : {}),
          ...(body.color !== undefined ? {color: body.color} : {}),
          ...(body.leadId !== undefined ? {leadId: body.leadId} : {}),
          ...(body.startDate !== undefined ? {startDate: body.startDate} : {}),
          ...(body.endDate !== undefined ? {endDate: body.endDate} : {}),
        },
        include: {
          members: {select: {userId: true}},
          tasks: {select: {status: {select: {category: true}}}},
        },
      });
      return toProjectSummary(updated);
    });
    await this.realtime?.emitProjectScopedEvent(
      workspaceId,
      result.id,
      result.visibility ?? 'workspace',
      'project:updated',
      result,
    );
    return result;
  }

  async deleteProject(workspaceId: string, key: string, userId: string, role: WorkspaceRole): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const {objectKeys, projectId, visibility, memberUserIds} = await this.prisma.$transaction(async (tx) => {
      // Align with Workspace -> Project -> Task lock hierarchy so concurrent removeMember (Workspace FOR UPDATE) cannot deadlock.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const locked = await tx.$queryRaw<{id: string; visibility: string}[]>`
        SELECT p.id, p.visibility FROM "Project" p
        WHERE p."workspaceId" = ${workspaceId} AND p.key = ${key}
          AND ${accessibleProjectSql(userId, role, 'p')}
        FOR UPDATE
      `;
      const row = locked[0];
      if (!row) {
        throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
      }
      // Lock child Task rows in deterministic order so concurrent confirmAttachment/updateTask cannot race and orphan files.
      await tx.$queryRaw`
        SELECT id FROM "Task"
        WHERE "projectId" = ${row.id}
        ORDER BY id
        FOR UPDATE
      `;
      const [attachments, projectMembers] = await Promise.all([
        tx.taskAttachment.findMany({
          where: {task: {projectId: row.id}},
          select: {objectKey: true},
        }),
        row.visibility === 'private'
          ? tx.projectMember.findMany({where: {projectId: row.id}, select: {userId: true}})
          : Promise.resolve([]),
      ]);
      await tx.task.deleteMany({where: {projectId: row.id}});
      await tx.project.delete({where: {id: row.id}});
      return {
        objectKeys: attachments.map((a) => a.objectKey),
        projectId: row.id,
        visibility: row.visibility as ProjectVisibility,
        memberUserIds: projectMembers.map((m) => m.userId),
      };
    });

    await this.realtime?.emitProjectScopedEvent(
      workspaceId,
      projectId,
      visibility,
      'project:deleted',
      {key},
      visibility === 'private' ? memberUserIds : undefined,
    );

    if (this.storage && objectKeys.length > 0) {
      const storage = this.storage;
      await Promise.all(
        objectKeys.map((objectKey) =>
          storage.delete(objectKey).catch((err) => {
            this.logger.warn(
              `Failed to delete attachment ${objectKey}: ${err instanceof Error ? err.message : String(err)}`,
            );
          }),
        ),
      );
    }
  }

  async listProjectMembers(
    workspaceId: string,
    key: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<ProjectMemberList> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.prisma.project.findUnique({
      where: {workspaceId_key: {workspaceId, key}},
      include: {members: {select: {userId: true}}},
    });
    if (!project || !hasProjectAccess(project.visibility, role, project.members.some((m) => m.userId === userId))) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    return this.buildProjectMemberList(this.prisma, workspaceId, project.id);
  }

  async addProjectMember(
    workspaceId: string,
    key: string,
    actorUserId: string,
    actorRole: WorkspaceRole,
    targetUserId: string,
  ): Promise<ProjectMemberList> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const {list, project} = await this.prisma.$transaction(async (tx) => {
      // Lock Workspace FOR SHARE -> Project FOR UPDATE so concurrent removeMember cannot leave a removed user in ProjectMember.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const locked = await this.lockProject(tx, workspaceId, key, actorUserId, actorRole);
      await this.verifyWorkspaceMember(tx, workspaceId, targetUserId, 'invalid_member');
      await tx.projectMember.upsert({
        where: {projectId_userId: {projectId: locked.id, userId: targetUserId}},
        create: {projectId: locked.id, userId: targetUserId},
        update: {},
      });
      return {list: await this.buildProjectMemberList(tx, workspaceId, locked.id), project: locked};
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {key});
    return list;
  }

  async removeProjectMember(
    workspaceId: string,
    key: string,
    actorUserId: string,
    actorRole: WorkspaceRole,
    targetUserId: string,
  ): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    if (targetUserId.includes('\0')) {
      throw new NotFoundException({code: 'member_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockProject(tx, workspaceId, key, actorUserId, actorRole);
      const removed = await tx.projectMember.deleteMany({
        where: {projectId: locked.id, userId: targetUserId},
      });
      if (removed.count === 0) {
        throw new NotFoundException({code: 'member_not_found'} satisfies ApiErrorBody);
      }
      return locked;
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {key});
  }

  private async lockProject(
    tx: Prisma.TransactionClient,
    workspaceId: string,
    key: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<{id: string; visibility: ProjectVisibility}> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const locked = await tx.$queryRaw<{id: string; visibility: string}[]>`
      SELECT p.id, p.visibility FROM "Project" p
      WHERE p."workspaceId" = ${workspaceId} AND p.key = ${key}
        AND ${accessibleProjectSql(userId, role, 'p')}
      FOR UPDATE
    `;
    const row = locked[0];
    if (!row) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    return {id: row.id, visibility: row.visibility as ProjectVisibility};
  }

  async createStatus(
    workspaceId: string,
    key: string,
    userId: string,
    role: WorkspaceRole,
    body: CreateProjectStatusRequest,
  ): Promise<TaskStatus> {
    const {created, project} = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockProject(tx, workspaceId, key, userId, role);
      const existing = await tx.taskStatus.findMany({where: {projectId: locked.id}, select: {slug: true}});
      const slug = slugifyStatusName(
        body.name,
        existing.map((s) => s.slug),
      );
      const row = await tx.taskStatus.create({
        data: {projectId: locked.id, slug, name: body.name, category: body.category, position: existing.length},
      });
      return {
        created: {id: row.slug, name: row.name, category: row.category as TaskStatusCategory},
        project: locked,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {
      key,
      status: created,
    });
    return created;
  }

  async updateStatus(
    workspaceId: string,
    key: string,
    statusId: string,
    userId: string,
    role: WorkspaceRole,
    body: UpdateProjectStatusRequest,
  ): Promise<TaskStatus> {
    if (statusId.includes('\0')) {
      throw new NotFoundException({code: 'status_not_found'} satisfies ApiErrorBody);
    }
    const {updated, project} = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockProject(tx, workspaceId, key, userId, role);
      const existing = await tx.taskStatus.findUnique({
        where: {projectId_slug: {projectId: locked.id, slug: statusId}},
        select: {id: true},
      });
      if (!existing) {
        throw new NotFoundException({code: 'status_not_found'} satisfies ApiErrorBody);
      }
      const row = await tx.taskStatus.update({
        where: {id: existing.id},
        data: {
          ...(body.name !== undefined ? {name: body.name} : {}),
          ...(body.category !== undefined ? {category: body.category} : {}),
        },
      });
      return {
        updated: {id: row.slug, name: row.name, category: row.category as TaskStatusCategory},
        project: locked,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {
      key,
      status: updated,
    });
    return updated;
  }

  async reorderStatuses(
    workspaceId: string,
    key: string,
    userId: string,
    role: WorkspaceRole,
    body: ReorderProjectStatusesRequest,
  ): Promise<ProjectStatusListResponse> {
    const {result, project} = await this.prisma.$transaction(async (tx) => {
      const locked = await this.lockProject(tx, workspaceId, key, userId, role);
      const existing = await tx.taskStatus.findMany({where: {projectId: locked.id}, orderBy: {position: 'asc'}});
      const bySlug = new Map(existing.map((s) => [s.slug, s]));
      const unique = new Set(body.statusIds);
      if (
        body.statusIds.length !== existing.length ||
        unique.size !== existing.length ||
        body.statusIds.some((slug) => !bySlug.has(slug))
      ) {
        throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
      }
      await Promise.all(
        body.statusIds.map((slug, position) =>
          tx.taskStatus.update({where: {id: bySlug.get(slug)!.id}, data: {position}}),
        ),
      );
      return {
        result: {
          statuses: body.statusIds.map((slug) => {
            const s = bySlug.get(slug)!;
            return {id: s.slug, name: s.name, category: s.category as TaskStatusCategory};
          }),
        },
        project: locked,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {
      key,
      statuses: result.statuses,
    });
    return result;
  }

  async deleteStatus(
    workspaceId: string,
    key: string,
    statusId: string,
    userId: string,
    role: WorkspaceRole,
    replacementStatusId?: string,
  ): Promise<ProjectStatusListResponse> {
    if (statusId.includes('\0')) {
      throw new NotFoundException({code: 'status_not_found'} satisfies ApiErrorBody);
    }
    const {result, project} = await this.prisma.$transaction(async (tx) => {
      // Align with Workspace -> Project -> Task lock hierarchy so concurrent removeMember (Workspace FOR UPDATE) cannot deadlock.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const locked = await this.lockProject(tx, workspaceId, key, userId, role);
      // Lock all project tasks in deterministic order so concurrent task mutations cannot assign to the deleted status.
      await tx.$queryRaw`
        SELECT id FROM "Task"
        WHERE "projectId" = ${locked.id}
        ORDER BY id
        FOR UPDATE
      `;
      const existing = await tx.taskStatus.findMany({where: {projectId: locked.id}, orderBy: {position: 'asc'}});
      const target = existing.find((s) => s.slug === statusId);
      if (!target) {
        throw new NotFoundException({code: 'status_not_found'} satisfies ApiErrorBody);
      }
      if (existing.length <= 1) {
        throw new ConflictException({code: 'last_status'} satisfies ApiErrorBody);
      }
      const replacement =
        replacementStatusId !== undefined
          ? existing.find((s) => s.slug === replacementStatusId && s.id !== target.id)
          : undefined;
      if (replacementStatusId !== undefined && !replacement) {
        throw new BadRequestException({code: 'invalid_status'} satisfies ApiErrorBody);
      }
      const taskCount = await tx.task.count({where: {projectId: locked.id, statusId: target.id}});
      if (taskCount > 0) {
        if (!replacement) {
          throw new ConflictException({code: 'status_in_use'} satisfies ApiErrorBody);
        }
        await tx.task.updateMany({
          where: {projectId: locked.id, statusId: target.id},
          data: {statusId: replacement.id},
        });
      }
      await tx.taskStatus.delete({where: {id: target.id}});
      const remaining = existing.filter((s) => s.id !== target.id);
      await Promise.all(
        remaining.map((s, position) =>
          s.position === position ? Promise.resolve() : tx.taskStatus.update({where: {id: s.id}, data: {position}}),
        ),
      );
      return {
        result: {
          statuses: remaining.map((s) => ({
            id: s.slug,
            name: s.name,
            category: s.category as TaskStatusCategory,
          })),
        },
        project: locked,
      };
    });
    await this.realtime?.emitProjectScopedEvent(workspaceId, project.id, project.visibility, 'project:updated', {
      key,
      statuses: result.statuses,
    });
    return result;
  }
}
