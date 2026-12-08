import {BadRequestException, ConflictException, Injectable, Logger, NotFoundException, Optional} from '@nestjs/common';
import {
  type ApiErrorBody,
  type CreateProjectRequest,
  DEFAULT_TASK_STATUSES,
  ProjectColor,
  type ProjectDetail,
  type ProjectList,
  type ProjectStatus,
  type ProjectSummary,
  type TaskStatusCategory,
  type UpdateProjectRequest,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {StorageService} from '../files/storage';
import {PrismaService} from '../prisma/prisma.service';

type ProjectRow = {
  id: string;
  key: string;
  name: string;
  status: string;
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
  ) {}

  private async assertLead(tx: Prisma.TransactionClient, workspaceId: string, leadId: string | null | undefined) {
    if (leadId === undefined || leadId === null) return;
    if (!leadId) {
      throw new BadRequestException({code: 'invalid_lead'} satisfies ApiErrorBody);
    }
    // Share-lock Workspace so concurrent removeMember (Workspace FOR UPDATE) cannot leave a removed user as lead.
    await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
    const member = await tx.workspaceMember.findUnique({
      where: {workspaceId_userId: {workspaceId, userId: leadId}},
      select: {id: true},
    });
    if (!member) {
      throw new BadRequestException({code: 'invalid_lead'} satisfies ApiErrorBody);
    }
  }

  async createProject(workspaceId: string, userId: string, body: CreateProjectRequest): Promise<ProjectSummary> {
    try {
      return await this.prisma.$transaction(async (tx) => {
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
            color,
            description: body.description ?? '',
            leadId: userId,
          },
        });
        await tx.projectMember.create({
          data: {projectId: project.id, userId},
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
  }

  async listProjects(workspaceId: string): Promise<ProjectList> {
    const rows = await this.prisma.project.findMany({
      where: {workspaceId},
      include: {
        members: {select: {userId: true}},
        tasks: {select: {status: {select: {category: true}}}},
      },
      orderBy: {createdAt: 'asc'},
    });

    return {projects: rows.map(toProjectSummary)};
  }

  async getProjectDetail(workspaceId: string, key: string): Promise<ProjectDetail> {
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
    if (!project) {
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

  async updateProject(workspaceId: string, key: string, body: UpdateProjectRequest): Promise<ProjectSummary> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    return this.prisma.$transaction(async (tx) => {
      await this.assertLead(tx, workspaceId, body.leadId);
      const locked = await tx.$queryRaw<{id: string; startDate: string | null; endDate: string | null}[]>`
        SELECT id, "startDate", "endDate" FROM "Project"
        WHERE "workspaceId" = ${workspaceId} AND key = ${key}
        FOR UPDATE
      `;
      const row = locked[0];
      if (!row) {
        throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
      }
      const nextStart = body.startDate !== undefined ? body.startDate : row.startDate;
      const nextEnd = body.endDate !== undefined ? body.endDate : row.endDate;
      if (nextStart && nextEnd && nextStart > nextEnd) {
        throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
      }
      const updated = await tx.project.update({
        where: {id: row.id},
        data: {
          ...(body.name !== undefined ? {name: body.name} : {}),
          ...(body.description !== undefined ? {description: body.description} : {}),
          ...(body.status !== undefined ? {status: body.status} : {}),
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
  }

  async deleteProject(workspaceId: string, key: string): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const objectKeys = await this.prisma.$transaction(async (tx) => {
      // Align with Workspace -> Project -> Task lock hierarchy so concurrent removeMember (Workspace FOR UPDATE) cannot deadlock.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const locked = await tx.$queryRaw<{id: string}[]>`
        SELECT id FROM "Project"
        WHERE "workspaceId" = ${workspaceId} AND key = ${key}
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
      const attachments = await tx.taskAttachment.findMany({
        where: {task: {projectId: row.id}},
        select: {objectKey: true},
      });
      await tx.task.deleteMany({where: {projectId: row.id}});
      await tx.project.delete({where: {id: row.id}});
      return attachments.map((a) => a.objectKey);
    });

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
}
