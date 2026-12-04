import {TaskStatusCategory, type ApiErrorBody, type DashboardSummary, type Task} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

/** The Dashboard numbers for a workspace's tasks. */
export function summarizeDashboard(tasks: Task[]): DashboardSummary {
  return {
    byStatus: TaskStatusCategory.options.map((category) => ({
      category,
      count: tasks.filter((t) => t.status.category === category).length,
    })),
  };
}

export const dashboardHandlers = [
  http.get('*/api/workspaces/:slug/dashboard', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const projectIds = new Set(db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.id));
    return HttpResponse.json(summarizeDashboard(db.tasks.filter((t) => projectIds.has(t.projectId))) satisfies DashboardSummary);
  }),
];
