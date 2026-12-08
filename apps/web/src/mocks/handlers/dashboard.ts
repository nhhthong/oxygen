import {
  DashboardQuery,
  TaskStatusCategory,
  isOpenStatus,
  type ApiErrorBody,
  type DashboardRange,
  type DashboardSummary,
  type Task,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, type MockProject} from '../db';
import {accessibleMockProjects, workspaceAccess} from './access';
import {summarize} from './projects';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

/** Open tasks per assignee, most loaded first; unassigned last. */
function workload(open: Task[]): DashboardSummary['workload'] {
  const counts = new Map<string | null, number>();
  for (const t of open) counts.set(t.assigneeId, (counts.get(t.assigneeId) ?? 0) + 1);
  const rows = [...counts]
    .filter(([userId]) => userId !== null)
    .map(([userId, n]) => ({userId, name: db.users.find((u) => u.id === userId)?.name ?? null, open: n}))
    .sort((a, b) => b.open - a.open || (a.name ?? '').localeCompare(b.name ?? ''));
  const unassigned = counts.get(null);
  return unassigned ? [...rows, {userId: null, name: null, open: unassigned}] : rows;
}

/** Activity on these tasks between `since` and `until`, newest first, at most 20. */
function recentActivity(tasks: Task[], since: string, until: string): DashboardSummary['activity'] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return db.activity
    .filter((a) => byId.has(a.taskId) && a.createdAt >= since && a.createdAt <= until)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20)
    .map((a) => {
      const task = byId.get(a.taskId)!;
      return {
        id: a.id,
        type: a.type,
        viaAgent: a.viaAgent,
        createdAt: a.createdAt,
        taskKey: task.key,
        taskTitle: task.title,
        actorName: db.users.find((u) => u.id === a.actorId)?.name ?? a.actorId,
      };
    });
}

/** The Dashboard numbers for a workspace's tasks and projects, looking back `range` days from `now`. */
export function summarizeDashboard(tasks: Task[], projects: MockProject[], range: DashboardRange, now: Date): DashboardSummary {
  const today = now.toISOString().slice(0, 10);
  const since = new Date(now.getTime() - Number(range) * 86_400_000).toISOString();
  const open = tasks.filter((t) => isOpenStatus(t.status));
  return {
    range,
    stats: {
      open: open.length,
      overdue: open.filter((t) => t.dueDate !== null && t.dueDate < today).length,
      // No completion time is stored: a done task's last update stands in for it.
      doneInRange: tasks.filter((t) => t.status.category === 'done' && t.updatedAt >= since).length,
      activeProjects: projects.filter((p) => p.status === 'active').length,
    },
    byStatus: TaskStatusCategory.options.map((category) => ({
      category,
      count: tasks.filter((t) => t.status.category === category).length,
    })),
    projects: projects
      .map((p) => ({key: p.key, name: p.name, progress: summarize(p, tasks).progress}))
      .sort((a, b) => a.name.localeCompare(b.name)),
    workload: workload(open),
    activity: recentActivity(tasks, since, now.toISOString()),
  };
}

export const dashboardHandlers = [
  http.get('*/api/workspaces/:slug/dashboard', ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const query = DashboardQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) return error('invalid_request', 400);
    const projects = accessibleMockProjects(access.workspace.id, db.sessionUserId!, access.role);
    const tasks = db.tasks.filter((t) => projects.some((p) => p.id === t.projectId));
    return HttpResponse.json(summarizeDashboard(tasks, projects, query.data.range, new Date()) satisfies DashboardSummary);
  }),
];
