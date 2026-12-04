import {
  BulkUpdateTasksRequest,
  CreateTaskRequest,
  TaskListQuery,
  isOpenStatus,
  type ApiErrorBody,
  type Task,
  type TaskDetail,
  type TaskList,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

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
  const numbers = db.tasks.filter((t) => t.projectId === project.id).map((t) => Number(t.key.split('-')[1]));
  const at = now.toISOString();
  const task: Task = {
    id: `t_new_${nextTask++}`,
    key: `${project.key}-${Math.max(0, ...numbers) + 1}`,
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

export const taskHandlers = [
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
    } satisfies TaskDetail);
  }),
];
