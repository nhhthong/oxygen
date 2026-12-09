import {BadRequestException, Injectable, NotFoundException} from '@nestjs/common';
import {
  type ApiErrorBody,
  type CompleteCycleRequest,
  type CompleteCycleResponse,
  type CreateCycleRequest,
  type Cycle,
  type CycleAnalytics,
  type CycleBurndownPoint,
  type CycleList,
  type CycleStatus,
  type CycleVelocityPoint,
  type UpdateCycleRequest,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {PrismaService} from '../prisma/prisma.service';
import {accessibleProjectSql, accessibleProjectWhere} from '../projects/project-access';

type CycleStats = {
  taskCount: number;
  doneTaskCount: number;
  totalEstimate: number;
  doneEstimate: number;
};

type CycleRow = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  startDate: Date;
  endDate: Date;
  status: string;
  createdAt: Date;
  updatedAt: Date;
};

function toCycleDto(row: CycleRow, projectKey: string, stats?: CycleStats): Cycle {
  return {
    id: row.id,
    projectId: row.projectId,
    projectKey,
    name: row.name,
    description: row.description,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    status: row.status as CycleStatus,
    taskCount: stats?.taskCount ?? 0,
    doneTaskCount: stats?.doneTaskCount ?? 0,
    totalEstimate: stats?.totalEstimate ?? 0,
    doneEstimate: stats?.doneEstimate ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class CyclesService {
  constructor(private readonly prisma: PrismaService) {}

  private async getCycleStats(
    client: PrismaService | Prisma.TransactionClient,
    cycleIds: string[],
  ): Promise<Map<string, CycleStats>> {
    const map = new Map<string, CycleStats>();
    if (cycleIds.length === 0) return map;
    const rows = await client.$queryRaw<
      {
        cycleId: string;
        taskCount: number;
        doneTaskCount: number;
        totalEstimate: number;
        doneEstimate: number;
      }[]
    >`
      SELECT
        t."cycleId" AS "cycleId",
        COUNT(*)::int AS "taskCount",
        COUNT(*) FILTER (WHERE s.category = 'done')::int AS "doneTaskCount",
        COALESCE(SUM(t.estimate), 0)::int AS "totalEstimate",
        COALESCE(SUM(t.estimate) FILTER (WHERE s.category = 'done'), 0)::int AS "doneEstimate"
      FROM "Task" t
      JOIN "TaskStatus" s ON s.id = t."statusId"
      WHERE t."cycleId" IN (${Prisma.join(cycleIds)})
      GROUP BY t."cycleId"
    `;
    for (const row of rows) {
      map.set(row.cycleId, {
        taskCount: row.taskCount,
        doneTaskCount: row.doneTaskCount,
        totalEstimate: row.totalEstimate,
        doneEstimate: row.doneEstimate,
      });
    }
    return map;
  }

  private async findAccessibleProject(
    workspaceId: string,
    projectKey: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<{id: string; key: string}> {
    if (projectKey.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.prisma.project.findFirst({
      where: {
        ...accessibleProjectWhere(workspaceId, userId, role),
        key: projectKey,
      },
      select: {id: true, key: true},
    });
    if (!project) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    return project;
  }

  async listCycles(
    workspaceId: string,
    projectKey: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<CycleList> {
    const project = await this.findAccessibleProject(workspaceId, projectKey, userId, role);
    const rows = await this.prisma.cycle.findMany({
      where: {projectId: project.id},
      orderBy: [{startDate: 'desc'}, {createdAt: 'desc'}],
    });
    const stats = await this.getCycleStats(
      this.prisma,
      rows.map((r) => r.id),
    );
    return {
      cycles: rows.map((r) => toCycleDto(r, project.key, stats.get(r.id))),
    };
  }

  async createCycle(
    workspaceId: string,
    projectKey: string,
    userId: string,
    role: WorkspaceRole,
    body: CreateCycleRequest,
  ): Promise<Cycle> {
    const project = await this.findAccessibleProject(workspaceId, projectKey, userId, role);
    const created = await this.prisma.cycle.create({
      data: {
        projectId: project.id,
        name: body.name,
        description: body.description ?? null,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        status: body.status ?? 'upcoming',
      },
    });
    return toCycleDto(created, project.key);
  }

  async updateCycle(
    workspaceId: string,
    projectKey: string,
    cycleId: string,
    userId: string,
    role: WorkspaceRole,
    body: UpdateCycleRequest,
  ): Promise<Cycle> {
    if (cycleId.includes('\0')) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.findAccessibleProject(workspaceId, projectKey, userId, role);
    const existing = await this.prisma.cycle.findFirst({
      where: {id: cycleId, projectId: project.id},
    });
    if (!existing) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }
    const nextStart = body.startDate !== undefined ? new Date(body.startDate) : existing.startDate;
    const nextEnd = body.endDate !== undefined ? new Date(body.endDate) : existing.endDate;
    if (nextEnd.getTime() < nextStart.getTime()) {
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }
    const updated = await this.prisma.cycle.update({
      where: {id: existing.id},
      data: {
        ...(body.name !== undefined ? {name: body.name} : {}),
        ...(body.description !== undefined ? {description: body.description} : {}),
        ...(body.startDate !== undefined ? {startDate: nextStart} : {}),
        ...(body.endDate !== undefined ? {endDate: nextEnd} : {}),
        ...(body.status !== undefined ? {status: body.status} : {}),
      },
    });
    const stats = await this.getCycleStats(this.prisma, [updated.id]);
    return toCycleDto(updated, project.key, stats.get(updated.id));
  }

  async deleteCycle(
    workspaceId: string,
    projectKey: string,
    cycleId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<void> {
    if (cycleId.includes('\0')) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.findAccessibleProject(workspaceId, projectKey, userId, role);
    const existing = await this.prisma.cycle.findFirst({
      where: {id: cycleId, projectId: project.id},
      select: {id: true},
    });
    if (!existing) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }
    await this.prisma.cycle.delete({where: {id: existing.id}});
  }

  async completeCycle(
    workspaceId: string,
    projectKey: string,
    cycleId: string,
    userId: string,
    role: WorkspaceRole,
    body: CompleteCycleRequest,
  ): Promise<CompleteCycleResponse> {
    if (projectKey.includes('\0')) {
      throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
    }
    if (cycleId.includes('\0')) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR SHARE`;
      const locked = await tx.$queryRaw<{id: string; key: string}[]>`
        SELECT p.id, p.key
        FROM "Project" AS p
        WHERE p."workspaceId" = ${workspaceId}
          AND p.key = ${projectKey}
          AND ${accessibleProjectSql(userId, role, 'p')}
        FOR UPDATE
      `;
      const project = locked[0];
      if (!project) {
        throw new NotFoundException({code: 'project_not_found'} satisfies ApiErrorBody);
      }

      const cycle = await tx.cycle.findFirst({
        where: {id: cycleId, projectId: project.id},
      });
      if (!cycle) {
        throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
      }

      if (cycle.status === 'completed') {
        throw new BadRequestException({code: 'invalid_cycle'} satisfies ApiErrorBody);
      }

      const targetCycleId = body.rolloverCycleId ?? null;
      if (targetCycleId !== null) {
        if (targetCycleId === cycle.id) {
          throw new BadRequestException({code: 'invalid_cycle'} satisfies ApiErrorBody);
        }
        const target = await tx.cycle.findFirst({
          where: {id: targetCycleId, projectId: project.id},
          select: {id: true},
        });
        if (!target) {
          throw new BadRequestException({code: 'invalid_cycle'} satisfies ApiErrorBody);
        }
      }

      const updatedCycle = await tx.cycle.update({
        where: {id: cycle.id},
        data: {status: 'completed'},
      });

      const rolloverResult = await tx.task.updateMany({
        where: {
          cycleId: cycle.id,
          status: {category: {not: 'done'}},
        },
        data: {cycleId: targetCycleId},
      });

      const stats = await this.getCycleStats(tx, [updatedCycle.id]);
      return {
        cycle: toCycleDto(updatedCycle, project.key, stats.get(updatedCycle.id)),
        rolledOverCount: rolloverResult.count,
      };
    });
  }

  async getCycleAnalytics(
    workspaceId: string,
    projectKey: string,
    cycleId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<CycleAnalytics> {
    if (cycleId.includes('\0')) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }
    const project = await this.findAccessibleProject(workspaceId, projectKey, userId, role);
    const cycle = await this.prisma.cycle.findFirst({
      where: {id: cycleId, projectId: project.id},
    });
    if (!cycle) {
      throw new NotFoundException({code: 'cycle_not_found'} satisfies ApiErrorBody);
    }

    const tasks = await this.prisma.task.findMany({
      where: {cycleId: cycle.id},
      select: {
        estimate: true,
        createdAt: true,
        updatedAt: true,
        status: {select: {category: true}},
      },
    });

    let completedTasks = 0;
    let totalEstimate = 0;
    let completedEstimate = 0;
    for (const task of tasks) {
      const est = task.estimate ?? 0;
      totalEstimate += est;
      if (task.status.category === 'done') {
        completedTasks += 1;
        completedEstimate += est;
      }
    }

    const burndown = buildBurndown(
      cycle.startDate,
      cycle.endDate,
      tasks.map((t) => ({
        createdAtMs: t.createdAt.getTime(),
        updatedAtMs: t.updatedAt.getTime(),
        isDone: t.status.category === 'done',
      })),
    );

    const recentCycles = await this.prisma.cycle.findMany({
      where: {projectId: project.id},
      orderBy: [{startDate: 'desc'}, {createdAt: 'desc'}],
      take: 6,
      select: {id: true, name: true},
    });
    recentCycles.reverse();
    const velocityStats = await this.getCycleStats(
      this.prisma,
      recentCycles.map((c) => c.id),
    );
    const velocity: CycleVelocityPoint[] = recentCycles.map((c) => {
      const s = velocityStats.get(c.id);
      return {
        cycleId: c.id,
        name: c.name,
        completedTasks: s?.doneTaskCount ?? 0,
        totalTasks: s?.taskCount ?? 0,
        completedEstimate: s?.doneEstimate ?? 0,
        totalEstimate: s?.totalEstimate ?? 0,
      };
    });

    return {
      cycleId: cycle.id,
      totalTasks: tasks.length,
      completedTasks,
      totalEstimate,
      completedEstimate,
      burndown,
      velocity,
    };
  }
}

const MS_PER_DAY = 86_400_000;
const MAX_BURNDOWN_POINTS = 60;

function buildBurndown(
  startDate: Date,
  endDate: Date,
  tasks: {createdAtMs: number; updatedAtMs: number; isDone: boolean}[],
): CycleBurndownPoint[] {
  const startDayMs = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const endDayMs = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  const totalDays = Math.max(1, Math.floor((endDayMs - startDayMs) / MS_PER_DAY) + 1);
  const pointCount = Math.min(totalDays, MAX_BURNDOWN_POINTS);
  const initialScope = tasks.length;
  const points: CycleBurndownPoint[] = [];

  for (let i = 0; i < pointCount; i++) {
    const dayOffset =
      totalDays <= MAX_BURNDOWN_POINTS ? i : Math.round((i * (totalDays - 1)) / (pointCount - 1));
    const dayMs = startDayMs + dayOffset * MS_PER_DAY;
    const dayEndMs = dayMs + MS_PER_DAY - 1;
    const date = new Date(dayMs).toISOString().slice(0, 10);
    const ideal = pointCount === 1 ? 0 : Number((initialScope * (1 - i / (pointCount - 1))).toFixed(2));
    let scope = 0;
    let remaining = 0;
    for (const t of tasks) {
      if (t.createdAtMs <= dayEndMs) {
        scope += 1;
        if (!(t.isDone && t.updatedAtMs <= dayEndMs)) {
          remaining += 1;
        }
      }
    }
    points.push({date, ideal, remaining, scope});
  }

  return points;
}

