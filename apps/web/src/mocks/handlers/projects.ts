import {isOpenStatus, type ApiErrorBody, type ProjectDetail, type ProjectList, type ProjectSummary, type Task} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, toProject, type MockProject} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

/** Progress counts done tasks against all tasks except canceled ones. */
export function summarize(project: MockProject, tasks: Task[]): ProjectSummary {
  const own = tasks.filter((t) => t.projectId === project.id);
  const counted = own.filter((t) => t.status.category !== 'canceled');
  const done = counted.filter((t) => t.status.category === 'done').length;
  return {
    ...toProject(project),
    progress: counted.length === 0 ? 0 : Math.round((done / counted.length) * 100),
    openTasks: own.filter((t) => isOpenStatus(t.status)).length,
  };
}

export const projectHandlers = [
  http.get('*/api/workspaces/:slug/projects', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const projects = db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => summarize(p, db.tasks));
    return HttpResponse.json({projects} satisfies ProjectList);
  }),
  http.get('*/api/workspaces/:slug/projects/:key', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const project = db.projects.find((p) => p.workspaceId === workspace.id && p.key === params.key);
    if (!project) return error('project_not_found', 404);
    return HttpResponse.json({project: summarize(project, db.tasks), statuses: project.statuses} satisfies ProjectDetail);
  }),
];
