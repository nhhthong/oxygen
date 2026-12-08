import {
  CreateProjectRequest,
  CreateProjectStatusRequest,
  DEFAULT_TASK_STATUSES,
  DeleteProjectStatusQuery,
  MEMBER_MANAGERS,
  ProjectColor,
  ReorderProjectStatusesRequest,
  UpdateProjectRequest,
  UpdateProjectStatusRequest,
  WORKSPACE_WRITERS,
  isOpenStatus,
  slugifyStatusName,
  type ApiErrorBody,
  type ProjectDetail,
  type ProjectList,
  type ProjectStatusListResponse,
  type ProjectSummary,
  type Task,
  type TaskStatus,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, toProject, type MockProject} from '../db';
import {workspaceAccess} from './access';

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

/** Updates a project in the mock db, or answers the error the endpoint returns. */
export function updateProject(
  workspaceId: string,
  key: string,
  patch: UpdateProjectRequest,
): ProjectSummary | {code: string; status: number} {
  if (key.includes('\0')) return {code: 'project_not_found', status: 404};
  if (patch.name?.includes('\0') || patch.description?.includes('\0')) {
    return {code: 'invalid_request', status: 400};
  }
  if (patch.leadId !== undefined && patch.leadId !== null) {
    if (!patch.leadId || !db.memberships.some((m) => m.workspaceId === workspaceId && m.userId === patch.leadId)) {
      return {code: 'invalid_lead', status: 400};
    }
  }
  const project = db.projects.find((p) => p.workspaceId === workspaceId && p.key === key);
  if (!project) return {code: 'project_not_found', status: 404};
  const nextStart = patch.startDate !== undefined ? patch.startDate : project.startDate;
  const nextEnd = patch.endDate !== undefined ? patch.endDate : project.endDate;
  if (nextStart && nextEnd && nextStart > nextEnd) {
    return {code: 'invalid_request', status: 400};
  }
  if (patch.name !== undefined) project.name = patch.name;
  if (patch.description !== undefined) project.description = patch.description;
  if (patch.status !== undefined) project.status = patch.status;
  if (patch.color !== undefined) project.color = patch.color;
  if (patch.leadId !== undefined) project.leadId = patch.leadId;
  if (patch.startDate !== undefined) project.startDate = patch.startDate;
  if (patch.endDate !== undefined) project.endDate = patch.endDate;
  return summarize(project, db.tasks);
}

/** Permanently deletes a project and all its child records in the mock db, or answers the error. */
export function deleteProject(workspaceId: string, key: string): {ok: true} | {code: string; status: number} {
  if (key.includes('\0')) return {code: 'project_not_found', status: 404};
  const index = db.projects.findIndex((p) => p.workspaceId === workspaceId && p.key === key);
  if (index === -1) return {code: 'project_not_found', status: 404};
  const project = db.projects[index]!;
  db.projects.splice(index, 1);
  db.projectMembers = db.projectMembers.filter((m) => m.projectId !== project.id);
  const removedTaskIds = new Set(db.tasks.filter((t) => t.projectId === project.id).map((t) => t.id));
  db.tasks = db.tasks.filter((t) => t.projectId !== project.id);
  db.comments = db.comments.filter((c) => !removedTaskIds.has(c.taskId));
  db.activity = db.activity.filter((a) => !removedTaskIds.has(a.taskId));
  db.attachments = db.attachments.filter((a) => !removedTaskIds.has(a.taskId));
  return {ok: true};
}

export const projectHandlers = [
  http.post('*/api/workspaces/:slug/projects', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = CreateProjectRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const result = createProject(access.workspace.id, body.data, db.sessionUserId!);
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies ProjectSummary, {status: 201});
  }),
  http.get('*/api/workspaces/:slug/projects', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const projects = db.projects.filter((p) => p.workspaceId === access.workspace.id).map((p) => summarize(p, db.tasks));
    return HttpResponse.json({projects} satisfies ProjectList);
  }),
  http.get('*/api/workspaces/:slug/projects/:key', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const project = db.projects.find((p) => p.workspaceId === access.workspace.id && p.key === params.key);
    if (!project) return error('project_not_found', 404);
    return HttpResponse.json({project: summarize(project, db.tasks), statuses: project.statuses} satisfies ProjectDetail);
  }),
  http.patch('*/api/workspaces/:slug/projects/:key', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const body = UpdateProjectRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const result = updateProject(access.workspace.id, String(params.key), body.data);
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies ProjectSummary);
  }),
  http.delete('*/api/workspaces/:slug/projects/:key', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const result = deleteProject(access.workspace.id, String(params.key));
    if ('code' in result) return error(result.code, result.status);
    return new HttpResponse(null, {status: 204});
  }),
  http.post('*/api/workspaces/:slug/projects/:key/statuses', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const body = CreateProjectStatusRequest.safeParse(raw);
    if (!body.success || body.data.name.includes('\0')) return error('invalid_request', 400);
    const key = String(params.key);
    if (key.includes('\0')) return error('project_not_found', 404);
    const project = db.projects.find((p) => p.workspaceId === access.workspace.id && p.key === key);
    if (!project) return error('project_not_found', 404);
    const created: TaskStatus = {
      id: slugifyStatusName(
        body.data.name,
        project.statuses.map((s) => s.id),
      ),
      name: body.data.name,
      category: body.data.category,
    };
    project.statuses = [...project.statuses, created];
    return HttpResponse.json(created satisfies TaskStatus, {status: 201});
  }),
  http.put('*/api/workspaces/:slug/projects/:key/statuses/reorder', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const body = ReorderProjectStatusesRequest.safeParse(raw);
    if (!body.success || body.data.statusIds.some((id) => id.includes('\0'))) return error('invalid_request', 400);
    const key = String(params.key);
    if (key.includes('\0')) return error('project_not_found', 404);
    const project = db.projects.find((p) => p.workspaceId === access.workspace.id && p.key === key);
    if (!project) return error('project_not_found', 404);
    const byId = new Map(project.statuses.map((s) => [s.id, s]));
    const unique = new Set(body.data.statusIds);
    if (
      body.data.statusIds.length !== project.statuses.length ||
      unique.size !== project.statuses.length ||
      body.data.statusIds.some((id) => !byId.has(id))
    ) {
      return error('invalid_request', 400);
    }
    project.statuses = body.data.statusIds.map((id) => byId.get(id)!);
    return HttpResponse.json({statuses: project.statuses} satisfies ProjectStatusListResponse);
  }),
  http.patch('*/api/workspaces/:slug/projects/:key/statuses/:statusId', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const body = UpdateProjectStatusRequest.safeParse(raw);
    if (!body.success || body.data.name?.includes('\0')) return error('invalid_request', 400);
    const key = String(params.key);
    const statusId = String(params.statusId);
    if (key.includes('\0')) return error('project_not_found', 404);
    if (statusId.includes('\0')) return error('status_not_found', 404);
    const project = db.projects.find((p) => p.workspaceId === access.workspace.id && p.key === key);
    if (!project) return error('project_not_found', 404);
    const idx = project.statuses.findIndex((s) => s.id === statusId);
    if (idx === -1) return error('status_not_found', 404);
    const prev = project.statuses[idx]!;
    const updated: TaskStatus = {
      id: prev.id,
      name: body.data.name ?? prev.name,
      category: body.data.category ?? prev.category,
    };
    project.statuses = project.statuses.map((s, i) => (i === idx ? updated : s));
    for (const task of db.tasks) {
      if (task.projectId === project.id && task.status.id === updated.id) {
        task.status = updated;
      }
    }
    return HttpResponse.json(updated satisfies TaskStatus);
  }),
  http.delete('*/api/workspaces/:slug/projects/:key/statuses/:statusId', ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, MEMBER_MANAGERS);
    if ('code' in access) return error(access.code, access.status);
    const replacementParams = new URL(request.url).searchParams.getAll('replacementStatusId');
    if (replacementParams.length > 1 || replacementParams.some((v) => v.includes('\0'))) {
      return error('invalid_request', 400);
    }
    const rawReplacement = replacementParams[0];
    const query = DeleteProjectStatusQuery.safeParse(
      rawReplacement === undefined ? {} : {replacementStatusId: rawReplacement},
    );
    if (!query.success) return error('invalid_request', 400);
    const key = String(params.key);
    const statusId = String(params.statusId);
    if (key.includes('\0')) return error('project_not_found', 404);
    if (statusId.includes('\0')) return error('status_not_found', 404);
    const project = db.projects.find((p) => p.workspaceId === access.workspace.id && p.key === key);
    if (!project) return error('project_not_found', 404);
    const target = project.statuses.find((s) => s.id === statusId);
    if (!target) return error('status_not_found', 404);
    if (project.statuses.length <= 1) return error('last_status', 409);
    const replacement =
      query.data.replacementStatusId !== undefined
        ? project.statuses.find((s) => s.id === query.data.replacementStatusId && s.id !== target.id)
        : undefined;
    if (query.data.replacementStatusId !== undefined && !replacement) {
      return error('invalid_status', 400);
    }
    const affected = db.tasks.filter((t) => t.projectId === project.id && t.status.id === target.id);
    if (affected.length > 0) {
      if (!replacement) return error('status_in_use', 409);
      for (const task of affected) task.status = replacement;
    }
    project.statuses = project.statuses.filter((s) => s.id !== target.id);
    return HttpResponse.json({statuses: project.statuses} satisfies ProjectStatusListResponse);
  }),
];
