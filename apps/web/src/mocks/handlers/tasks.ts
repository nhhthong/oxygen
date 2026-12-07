import {
  BulkUpdateTasksRequest,
  ConfirmAttachmentRequest,
  CreateCommentRequest,
  CreateTaskRequest,
  PresignAttachmentRequest,
  UpdateTaskRequest,
  TaskListQuery,
  canDeleteTask,
  isOpenStatus,
  type ApiErrorBody,
  type PresignAttachmentResponse,
  type Task,
  type TaskAttachment,
  type TaskComment,
  type TaskDetail,
  type TaskList,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, type MockProject} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

let nextActivity = 1;

/**
 * Applies a bulk change in the mock db: all or nothing. A task whose value already matches is left alone and logs nothing.
 * Returns the updated tasks, or the error the endpoint answers.
 */
export function bulkUpdate(
  workspaceId: string,
  {taskIds, statusId, assigneeId}: BulkUpdateTasksRequest,
  actorId: string,
  now: Date,
): {tasks: Task[]} | {code: string; status: number} {
  const projects = db.projects.filter((p) => p.workspaceId === workspaceId);
  const tasks = taskIds.map((id) => db.tasks.find((t) => t.id === id && projects.some((p) => p.id === t.projectId)));
  if (tasks.some((t) => !t)) return {code: 'task_not_found', status: 404};
  const statusOf = (task: Task) => projects.find((p) => p.id === task.projectId)!.statuses.find((s) => s.id === statusId);
  if (statusId !== undefined && (tasks as Task[]).some((t) => !statusOf(t))) return {code: 'invalid_status', status: 400};
  if (assigneeId && !db.memberships.some((m) => m.workspaceId === workspaceId && m.userId === assigneeId)) {
    return {code: 'invalid_assignee', status: 400};
  }

  const at = now.toISOString();
  const log = (task: Task, type: 'status_changed' | 'assigned') =>
    db.activity.push({id: `a_bulk_${nextActivity++}`, taskId: task.id, actorId, type, viaAgent: false, createdAt: at});
  for (const task of tasks as Task[]) {
    const status = statusOf(task);
    if (status && status.id !== task.status.id) {
      task.status = status;
      task.updatedAt = at;
      log(task, 'status_changed');
    }
    if (assigneeId !== undefined && assigneeId !== task.assigneeId) {
      task.assigneeId = assigneeId;
      task.updatedAt = at;
      log(task, 'assigned');
    }
  }
  return {tasks: tasks as Task[]};
}

let nextTask = 1;

function nextSeqFor(project: MockProject): number {
  if (project.nextTaskSeq === undefined) {
    const numbers = db.tasks.filter((t) => t.projectId === project.id).map((t) => Number(t.key.split('-')[1]));
    project.nextTaskSeq = Math.max(0, ...numbers) + 1;
  }
  return project.nextTaskSeq;
}

function purgeByTaskId<T extends {taskId: string}>(list: T[], taskId: string) {
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i]!.taskId === taskId) list.splice(i, 1);
  }
}

/** Adds a task to the mock db with the project's next key and first unstarted status, or answers the error. */
export function createTask(
  workspaceId: string,
  request: CreateTaskRequest,
  actorId: string,
  now: Date,
): Task | {code: string; status: number} {
  const {projectId, title, priority, assigneeId} = CreateTaskRequest.parse(request);
  const project = db.projects.find((p) => p.id === projectId && p.workspaceId === workspaceId);
  if (!project) return {code: 'project_not_found', status: 404};
  if (assigneeId && !db.memberships.some((m) => m.workspaceId === workspaceId && m.userId === assigneeId)) {
    return {code: 'invalid_assignee', status: 400};
  }
  const seq = nextSeqFor(project);
  project.nextTaskSeq = seq + 1;
  const at = now.toISOString();
  const task: Task = {
    id: `t_new_${nextTask++}`,
    key: `${project.key}-${seq}`,
    projectId: project.id,
    title,
    description: '',
    status: project.statuses.find((s) => s.category === 'unstarted') ?? project.statuses[0]!,
    priority,
    assigneeId,
    dueDate: null,
    labels: [],
    creatorId: actorId,
    createdAt: at,
    updatedAt: at,
  };
  db.tasks.push(task);
  db.activity.push({id: `a_${task.id}_0`, taskId: task.id, actorId, type: 'created', viaAgent: false, createdAt: at});
  return task;
}

/** Permanently removes a task and its child records in the mock db per D-11, or answers the error. */
export function deleteTask(
  workspaceId: string,
  key: string,
  actorId: string,
): {ok: true} | {code: string; status: number} {
  const membership = db.memberships.find((m) => m.workspaceId === workspaceId && m.userId === actorId);
  if (!membership) return {code: 'workspace_not_found', status: 404};
  const projects = db.projects.filter((p) => p.workspaceId === workspaceId);
  const index = db.tasks.findIndex((t) => t.key === key && projects.some((p) => p.id === t.projectId));
  if (index === -1) return {code: 'task_not_found', status: 404};
  const task = db.tasks[index]!;
  if (!canDeleteTask(membership.role, actorId, task.creatorId)) return {code: 'forbidden', status: 403};
  const project = projects.find((p) => p.id === task.projectId)!;
  const seq = Number(task.key.split('-')[1]);
  project.nextTaskSeq = Math.max(nextSeqFor(project), seq + 1);
  db.tasks.splice(index, 1);
  purgeByTaskId(db.comments, task.id);
  purgeByTaskId(db.activity, task.id);
  purgeByTaskId(db.attachments, task.id);
  return {ok: true};
}

let nextEntry = 1;

/** The signed-in user's task of this workspace, or the error response. */
function findTask(slug: unknown, key: unknown) {
  const userId = db.sessionUserId;
  if (!userId) return {response: error('unauthenticated', 401)};
  const workspace = db.workspaces.find((w) => w.slug === slug);
  if (!workspace) return {response: error('workspace_not_found', 404)};
  const task = db.tasks.find((t) => t.key === key && db.projects.some((p) => p.id === t.projectId && p.workspaceId === workspace.id));
  if (!task) return {response: error('task_not_found', 404)};
  return {userId, workspace, task};
}

export const taskHandlers = [
  http.patch('*/api/workspaces/:slug/tasks/:key', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    const {userId, workspace, task} = found;
    const body = UpdateTaskRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const {statusId, assigneeId, ...fields} = body.data;
    if (statusId !== undefined || assigneeId !== undefined) {
      const result = bulkUpdate(workspace.id, {taskIds: [task.id], statusId, assigneeId}, userId, new Date());
      if ('code' in result) return error(result.code, result.status);
    }
    Object.assign(task, fields, {updatedAt: new Date().toISOString()});
    return HttpResponse.json(task satisfies Task);
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/comments', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    const body = CreateCommentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const at = new Date().toISOString();
    const comment: TaskComment = {id: `c_new_${nextEntry++}`, taskId: found.task.id, authorId: found.userId, body: body.data.body, createdAt: at};
    db.comments.push(comment);
    db.activity.push({id: `a_comment_${nextEntry++}`, taskId: found.task.id, actorId: found.userId, type: 'commented', viaAgent: false, createdAt: at});
    return HttpResponse.json(comment, {status: 201});
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/attachments/presign', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    const body = PresignAttachmentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const objectKey = `mock/${nextEntry++}`;
    return HttpResponse.json({objectKey, uploadUrl: `/api/storage?key=${objectKey}`} satisfies PresignAttachmentResponse);
  }),
  http.put('*/api/storage', () => HttpResponse.json({})),
  http.post('*/api/workspaces/:slug/tasks/:key/attachments', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    const body = ConfirmAttachmentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const {objectKey, ...meta} = body.data;
    const attachment: TaskAttachment = {
      id: `f_${nextEntry++}`,
      taskId: found.task.id,
      uploaderId: found.userId,
      downloadUrl: `/api/storage?key=${objectKey}`,
      createdAt: new Date().toISOString(),
      ...meta,
    };
    db.attachments.push(attachment);
    return HttpResponse.json(attachment, {status: 201});
  }),
  http.post('*/api/workspaces/:slug/tasks', async ({params, request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const body = CreateTaskRequest.safeParse(await request.json().catch(() => null));
    if (!body.success) return error('invalid_request', 400);
    const result = createTask(workspace.id, body.data, userId, new Date());
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies Task, {status: 201});
  }),
  http.patch('*/api/workspaces/:slug/tasks', async ({params, request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const body = BulkUpdateTasksRequest.safeParse(await request.json().catch(() => null));
    if (!body.success) return error('invalid_request', 400);
    const result = bulkUpdate(workspace.id, body.data, userId, new Date());
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies TaskList);
  }),
  http.get('*/api/workspaces/:slug/tasks', ({params, request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const query = TaskListQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) return error('invalid_request', 400);
    const {assignee, project, status, sort, limit} = query.data;

    const projectIds = new Set(db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.id));
    let tasks = db.tasks.filter((t) => projectIds.has(t.projectId));
    if (project) tasks = tasks.filter((t) => t.key.startsWith(`${project}-`));
    if (assignee) tasks = tasks.filter((t) => t.assigneeId === (assignee === 'me' ? userId : assignee));
    if (status === 'open') tasks = tasks.filter((t) => isOpenStatus(t.status));
    // Nearest due first; tasks without a due date go last.
    if (sort === 'due') tasks = tasks.toSorted((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
    return HttpResponse.json({tasks: tasks.slice(0, limit)} satisfies TaskList);
  }),
  http.get('*/api/workspaces/:slug/tasks/:key', ({params}) => {
    if (!db.sessionUserId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const projectIds = new Set(db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.id));
    const task = db.tasks.find((t) => t.key === params.key && projectIds.has(t.projectId));
    if (!task) return error('task_not_found', 404);
    const byDate = <T extends {createdAt: string}>(a: T, b: T) => a.createdAt.localeCompare(b.createdAt);
    return HttpResponse.json({
      task,
      comments: db.comments.filter((c) => c.taskId === task.id).toSorted(byDate),
      activity: db.activity.filter((a) => a.taskId === task.id).toSorted(byDate),
      attachments: db.attachments.filter((a) => a.taskId === task.id),
    } satisfies TaskDetail);
  }),
  http.delete('*/api/workspaces/:slug/tasks/:key', ({params}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const workspace = db.workspaces.find((w) => w.slug === params.slug);
    if (!workspace) return error('workspace_not_found', 404);
    const result = deleteTask(workspace.id, String(params.key), userId);
    if ('code' in result) return error(result.code, result.status);
    return new HttpResponse(null, {status: 204});
  }),
];
