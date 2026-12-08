import {Injectable} from '@nestjs/common';
import {
  type DashboardRange,
  type DashboardSummary,
  TaskStatusCategory,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {PrismaService} from '../prisma/prisma.service';
import {accessibleProjectWhere} from '../projects/project-access';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
    range: DashboardRange,
  ): Promise<DashboardSummary> {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const since = new Date(now.getTime() - Number(range) * 86_400_000);
    const projectFilter = accessibleProjectWhere(workspaceId, userId, role);

    const [projects, tasks, activities] = await Promise.all([
      this.prisma.project.findMany({
        where: projectFilter,
        select: {id: true, key: true, name: true, status: true},
        orderBy: {name: 'asc'},
      }),
      this.prisma.task.findMany({
        where: {project: projectFilter},
        select: {
          id: true,
          key: true,
          title: true,
          projectId: true,
          assigneeId: true,
          dueDate: true,
          updatedAt: true,
          status: {select: {category: true}},
        },
      }),
      this.prisma.taskActivity.findMany({
        where: {
          task: {project: projectFilter},
          createdAt: {gte: since, lte: now},
        },
        include: {task: {select: {key: true, title: true}}},
        orderBy: {createdAt: 'desc'},
        take: 20,
      }),
    ]);

    const open = tasks.filter((t) => t.status.category !== 'done' && t.status.category !== 'canceled');

    const assignedCounts = new Map<string, number>();
    let unassignedCount = 0;
    for (const t of open) {
      if (t.assigneeId === null) {
        unassignedCount += 1;
      } else {
        assignedCounts.set(t.assigneeId, (assignedCounts.get(t.assigneeId) ?? 0) + 1);
      }
    }

    const userIds = new Set<string>([
      ...assignedCounts.keys(),
      ...activities.map((a) => a.actorId),
    ]);
    const users =
      userIds.size > 0
        ? await this.prisma.user.findMany({
            where: {id: {in: [...userIds]}},
            select: {id: true, name: true},
          })
        : [];
    const userNames = new Map(users.map((u) => [u.id, u.name]));

    const assignedWorkload = [...assignedCounts.entries()]
      .map(([userId, count]) => ({userId, name: userNames.get(userId) ?? null, open: count}))
      .sort((a, b) => b.open - a.open || (a.name ?? '').localeCompare(b.name ?? ''));
    const workload = unassignedCount
      ? [...assignedWorkload, {userId: null, name: null, open: unassignedCount}]
      : assignedWorkload;

    const projectStats = new Map<string, {counted: number; done: number}>();
    for (const t of tasks) {
      if (t.status.category === 'canceled') continue;
      const entry = projectStats.get(t.projectId) ?? {counted: 0, done: 0};
      entry.counted += 1;
      if (t.status.category === 'done') entry.done += 1;
      projectStats.set(t.projectId, entry);
    }

    const projectSummaries = projects.map((p) => {
      const entry = projectStats.get(p.id);
      return {
        key: p.key,
        name: p.name,
        progress: !entry || entry.counted === 0 ? 0 : Math.round((entry.done / entry.counted) * 100),
      };
    });

    const statusCounts = new Map<string, number>();
    for (const t of tasks) {
      statusCounts.set(t.status.category, (statusCounts.get(t.status.category) ?? 0) + 1);
    }

    return {
      range,
      stats: {
        open: open.length,
        overdue: open.filter((t) => t.dueDate !== null && t.dueDate < today).length,
        doneInRange: tasks.filter((t) => t.status.category === 'done' && t.updatedAt >= since).length,
        activeProjects: projects.filter((p) => p.status === 'active').length,
      },
      byStatus: TaskStatusCategory.options.map((category) => ({
        category,
        count: statusCounts.get(category) ?? 0,
      })),
      projects: projectSummaries,
      workload,
      activity: activities.map((a) => ({
        id: a.id,
        type: a.type as DashboardSummary['activity'][number]['type'],
        viaAgent: a.viaAgent,
        createdAt: a.createdAt.toISOString(),
        taskKey: a.task.key,
        taskTitle: a.task.title,
        actorName: userNames.get(a.actorId) ?? a.actorId,
      })),
    };
  }
}
