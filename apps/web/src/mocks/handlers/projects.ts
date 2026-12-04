import {
  CreateProjectRequest,
  DEFAULT_TASK_STATUSES,
  ProjectColor,
  isOpenStatus,
  type ApiErrorBody,
  type ProjectDetail,
  type ProjectList,
  type ProjectSummary,
  type Task,
} from '@oxygen-pm/shared';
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

/** Adds a project to the mock db, or answers the error the endpoint returns. */
export function createProject(
  workspaceId: string,
  {name, key, description}: CreateProjectRequest,
  userId: string,
): ProjectSummary | {code: string; status: number} {
  const siblings = db.projects.filter((p) => p.workspaceId === workspaceId);
  if (siblings.some((p) => p.key === key)) return {code: 'project_key_taken', status: 409};
  const color = ProjectColor.options.find((c) => !siblings.some((p) => p.color === c)) ?? 'blue';
  const project: MockProject = {
    id: `p_${workspaceId}_${key.toLowerCase()}`,
    workspaceId,
    key,
    name,
    status: 'active',
    statuses: [...DEFAULT_TASK_STATUSES],
    color,
    description: description ?? '',
    leadId: userId,
    startDate: null,
    endDate: null,
  };
  db.projects.push(project);
  db.projectMembers.push({projectId: project.id, userId});
  return summarize(project, []);
}

export const projectHandlers = [
  http.post('*/api/workspaces/:slug/projects', async ({params, request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const body = CreateProjectRequest.safeParse(await request.json().catch(() => null));
    if (!body.success) return error('invalid_request', 400);
    const result = createProject(workspace.id, body.data, userId);
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies ProjectSummary, {status: 201});
  }),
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
