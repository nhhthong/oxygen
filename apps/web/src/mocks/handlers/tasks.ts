import {
  BulkUpdateTasksRequest,
  ConfirmAttachmentRequest,
  CreateCommentRequest,
  CreateTaskDependencyRequest,
  CreateTaskRequest,
  PresignAttachmentRequest,
  UpdateCommentRequest,
  UpdateTaskRequest,
  TaskListQuery,
  WORKSPACE_WRITERS,
  canDeleteAttachment,
  canDeleteTask,
  canManageComment,
  decodeTaskCursor,
  encodeTaskCursor,
  isOpenStatus,
  type ApiErrorBody,
  type PresignAttachmentResponse,
  type Task,
  type TaskAttachment,
  type TaskComment,
  type TaskDependencies,
  type TaskDependencyItem,
  type TaskDetail,
  type TaskList,
  type TaskWatchersResponse,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, type MockProject} from '../db';
import {accessibleMockProjects, canAccessMockProject, workspaceAccess} from './access';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

let nextActivity = 1;

function addMockWatcher(taskId: string, userId: string | null | undefined) {
  if (!userId) return;
  if (!db.watchers.some((w) => w.taskId === taskId && w.userId === userId)) {
    db.watchers.push({taskId, userId});
  }
}

function watcherIdsFor(taskId: string): string[] {
  return db.watchers.filter((w) => w.taskId === taskId).map((w) => w.userId);
}

function actorAccessibleProjects(workspaceId: string, actorId: string, role?: WorkspaceRole): MockProject[] {
  const resolvedRole = role ?? db.memberships.find((m) => m.workspaceId === workspaceId && m.userId === actorId)?.role;
  if (!resolvedRole) return db.projects.filter((p) => p.workspaceId === workspaceId && p.visibility !== 'private');
  return accessibleMockProjects(workspaceId, actorId, resolvedRole);
}

/**
 * Applies a bulk change in the mock db: all or nothing. A task whose value already matches is left alone and logs nothing.
 * Returns the updated tasks, or the error the endpoint answers.
 */
export function bulkUpdate(
  workspaceId: string,
  {taskIds, statusId, assigneeId}: BulkUpdateTasksRequest,
  actorId: string,
  now: Date,
  actorRole?: WorkspaceRole,
): {tasks: Task[]} | {code: string; status: number} {
  const projects = actorAccessibleProjects(workspaceId, actorId, actorRole);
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
      if (assigneeId) addMockWatcher(task.id, assigneeId);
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

function blockedByCountFor(taskId: string, accessibleProjectIds?: Set<string>): number {
  let count = 0;
  for (const dep of db.dependencies) {
    if (dep.type !== 'blocks' || dep.targetTaskId !== taskId) continue;
    const src = db.tasks.find((t) => t.id === dep.sourceTaskId);
    if (src && src.status.category !== 'done' && (!accessibleProjectIds || accessibleProjectIds.has(src.projectId))) {
      count += 1;
    }
  }
  return count;
}

function dependenciesFor(taskId: string, accessibleProjectIds?: Set<string>): TaskDependencies {
  const blocks: TaskDependencyItem[] = [];
  const blockedBy: TaskDependencyItem[] = [];
  const relatesTo: TaskDependencyItem[] = [];
  const canSee = (t: Task | undefined): t is Task =>
    Boolean(t && (!accessibleProjectIds || accessibleProjectIds.has(t.projectId)));
  const toItem = (depId: string, linked: Task): TaskDependencyItem => ({
    id: depId,
    taskId: linked.id,
    key: linked.key,
    title: linked.title,
    status: linked.status,
  });
  for (const dep of db.dependencies) {
    if (dep.sourceTaskId !== taskId && dep.targetTaskId !== taskId) continue;
    if (dep.type === 'blocks') {
      if (dep.sourceTaskId === taskId) {
        const target = db.tasks.find((t) => t.id === dep.targetTaskId);
        if (canSee(target)) blocks.push(toItem(dep.id, target));
      } else {
        const source = db.tasks.find((t) => t.id === dep.sourceTaskId);
        if (canSee(source)) blockedBy.push(toItem(dep.id, source));
      }
    } else if (dep.type === 'relates_to') {
      const otherId = dep.sourceTaskId === taskId ? dep.targetTaskId : dep.sourceTaskId;
      const other = db.tasks.find((t) => t.id === otherId);
      if (canSee(other)) relatesTo.push(toItem(dep.id, other));
    }
  }
  return {blocks, blockedBy, relatesTo};
}

function withSubtaskRollup(task: Task, accessibleProjectIds?: Set<string>): Task {
  let subtaskCount = 0;
  let subtaskDoneCount = 0;
  for (const candidate of db.tasks) {
    if (candidate.parentId === task.id) {
      subtaskCount += 1;
      if (candidate.status.category === 'done') subtaskDoneCount += 1;
    }
  }
  return {
    ...task,
    parentId: task.parentId ?? null,
    cycleId: task.cycleId ?? null,
    subtaskCount,
    subtaskDoneCount,
    blockedByCount: blockedByCountFor(task.id, accessibleProjectIds),
  };
}

/** Adds a task to the mock db with the project's next key and first unstarted status, or answers the error. */
export function createTask(
  workspaceId: string,
  request: CreateTaskRequest,
  actorId: string,
  now: Date,
  actorRole?: WorkspaceRole,
): Task | {code: string; status: number} {
  const {projectId, parentId, cycleId, title, priority, assigneeId, estimate} = CreateTaskRequest.parse(request);
  const project = actorAccessibleProjects(workspaceId, actorId, actorRole).find((p) => p.id === projectId);
  if (!project) return {code: 'project_not_found', status: 404};
  if (assigneeId && !db.memberships.some((m) => m.workspaceId === workspaceId && m.userId === assigneeId)) {
    return {code: 'invalid_assignee', status: 400};
  }
  const resolvedParentId = parentId ?? null;
  if (resolvedParentId !== null) {
    const parent = db.tasks.find((t) => t.id === resolvedParentId);
    if (!parent || parent.projectId !== project.id || (parent.parentId ?? null) !== null) {
      return {code: 'invalid_parent', status: 400};
    }
  }
  const resolvedCycleId = cycleId ?? null;
  if (resolvedCycleId !== null) {
    const cycle = db.cycles.find((c) => c.id === resolvedCycleId && c.projectId === project.id);
    if (!cycle) return {code: 'invalid_cycle', status: 400};
  }
  const seq = nextSeqFor(project);
  project.nextTaskSeq = seq + 1;
  const at = now.toISOString();
  const task: Task = {
    id: `t_new_${nextTask++}`,
    key: `${project.key}-${seq}`,
    projectId: project.id,
    parentId: resolvedParentId,
    cycleId: resolvedCycleId,
    title,
    description: '',
    status: project.statuses.find((s) => s.category === 'unstarted') ?? project.statuses[0]!,
    priority,
    assigneeId,
    dueDate: null,
    estimate: estimate ?? null,
    labels: [],
    subtaskCount: 0,
    subtaskDoneCount: 0,
    blockedByCount: 0,
    creatorId: actorId,
    createdAt: at,
    updatedAt: at,
  };
  db.tasks.push(task);
  db.activity.push({id: `a_${task.id}_0`, taskId: task.id, actorId, type: 'created', viaAgent: false, createdAt: at});
  addMockWatcher(task.id, actorId);
  addMockWatcher(task.id, assigneeId);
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
  const projects = accessibleMockProjects(workspaceId, actorId, membership.role);
  const index = db.tasks.findIndex((t) => t.key === key && projects.some((p) => p.id === t.projectId));
  if (index === -1) return {code: 'task_not_found', status: 404};
  const task = db.tasks[index]!;
  if (!canDeleteTask(membership.role, actorId, task.creatorId)) return {code: 'forbidden', status: 403};
  const project = projects.find((p) => p.id === task.projectId)!;
  const seq = Number(task.key.split('-')[1]);
  project.nextTaskSeq = Math.max(nextSeqFor(project), seq + 1);
  for (const candidate of db.tasks) {
    if (candidate.parentId === task.id) candidate.parentId = null;
  }
  db.tasks.splice(index, 1);
  purgeByTaskId(db.comments, task.id);
  purgeByTaskId(db.activity, task.id);
  purgeByTaskId(db.attachments, task.id);
  purgeByTaskId(db.watchers, task.id);
  for (let i = db.dependencies.length - 1; i >= 0; i--) {
    const dep = db.dependencies[i]!;
    if (dep.sourceTaskId === task.id || dep.targetTaskId === task.id) db.dependencies.splice(i, 1);
  }
  return {ok: true};
}

let nextEntry = 1;

/** The signed-in user's task of this workspace, or the error response. */
function findTask(slug: unknown, key: unknown, roles?: readonly WorkspaceRole[]) {
  const access = workspaceAccess(db.sessionUserId, slug, roles);
  if ('code' in access) return {response: error(access.code, access.status)};
  const userId = db.sessionUserId!;
  const task = db.tasks.find((t) => {
    if (t.key !== key) return false;
    const project = db.projects.find((p) => p.id === t.projectId && p.workspaceId === access.workspace.id);
    return Boolean(project && canAccessMockProject(project, userId, access.role));
  });
  if (!task) return {response: error('task_not_found', 404)};
  return {userId, workspace: access.workspace, role: access.role, task};
}

export const taskHandlers = [
  http.patch('*/api/workspaces/:slug/tasks/:key', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const {userId, workspace, role, task} = found;
    const body = UpdateTaskRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const {statusId, assigneeId, ...fields} = body.data;
    if (fields.cycleId !== undefined && fields.cycleId !== null) {
      const cycle = db.cycles.find((c) => c.id === fields.cycleId && c.projectId === task.projectId);
      if (!cycle) return error('invalid_cycle', 400);
    }
    if (statusId !== undefined || assigneeId !== undefined) {
      const result = bulkUpdate(workspace.id, {taskIds: [task.id], statusId, assigneeId}, userId, new Date(), role);
      if ('code' in result) return error(result.code, result.status);
    }
    Object.assign(task, fields, {updatedAt: new Date().toISOString()});
    const projectIds = new Set(accessibleMockProjects(workspace.id, userId, role).map((p) => p.id));
    return HttpResponse.json(withSubtaskRollup(task, projectIds) satisfies Task);
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/comments', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const body = CreateCommentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const at = new Date().toISOString();
    const comment: TaskComment = {
      id: `c_new_${nextEntry++}`,
      taskId: found.task.id,
      authorId: found.userId,
      body: body.data.body,
      createdAt: at,
      updatedAt: null,
    };
    db.comments.push(comment);
    db.activity.push({id: `a_comment_${nextEntry++}`, taskId: found.task.id, actorId: found.userId, type: 'commented', viaAgent: false, createdAt: at});
    addMockWatcher(found.task.id, found.userId);
    return HttpResponse.json(comment, {status: 201});
  }),
  http.patch('*/api/workspaces/:slug/tasks/:key/comments/:commentId', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const body = UpdateCommentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const comment = db.comments.find((c) => c.id === params.commentId && c.taskId === found.task.id);
    if (!comment) return error('comment_not_found', 404);
    if (!canManageComment(found.role, found.userId, comment.authorId)) return error('forbidden', 403);
    comment.body = body.data.body;
    comment.updatedAt = new Date().toISOString();
    return HttpResponse.json(comment satisfies TaskComment);
  }),
  http.delete('*/api/workspaces/:slug/tasks/:key/comments/:commentId', ({params}) => {
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const index = db.comments.findIndex((c) => c.id === params.commentId && c.taskId === found.task.id);
    if (index === -1) return error('comment_not_found', 404);
    if (!canManageComment(found.role, found.userId, db.comments[index]!.authorId)) return error('forbidden', 403);
    db.comments.splice(index, 1);
    return new HttpResponse(null, {status: 204});
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/attachments/presign', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const body = PresignAttachmentRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const objectKey = `mock/${nextEntry++}`;
    return HttpResponse.json({objectKey, uploadUrl: `/api/storage?key=${objectKey}`} satisfies PresignAttachmentResponse);
  }),
  http.put('*/api/storage', () => HttpResponse.json({})),
  http.post('*/api/workspaces/:slug/tasks/:key/attachments', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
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
  http.delete('*/api/workspaces/:slug/tasks/:key/attachments/:attachmentId', ({params}) => {
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const index = db.attachments.findIndex((a) => a.id === params.attachmentId && a.taskId === found.task.id);
    if (index === -1) return error('attachment_not_found', 404);
    if (!canDeleteAttachment(found.role, found.userId, db.attachments[index]!.uploaderId)) return error('forbidden', 403);
    db.attachments.splice(index, 1);
    return new HttpResponse(null, {status: 204});
  }),
  http.post('*/api/workspaces/:slug/tasks', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = CreateTaskRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const result = createTask(access.workspace.id, body.data, db.sessionUserId!, new Date(), access.role);
    if ('code' in result) return error(result.code, result.status);
    return HttpResponse.json(result satisfies Task, {status: 201});
  }),
  http.patch('*/api/workspaces/:slug/tasks', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = BulkUpdateTasksRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const result = bulkUpdate(access.workspace.id, body.data, db.sessionUserId!, new Date(), access.role);
    if ('code' in result) return error(result.code, result.status);
    const projectIds = new Set(accessibleMockProjects(access.workspace.id, db.sessionUserId!, access.role).map((p) => p.id));
    return HttpResponse.json({tasks: result.tasks.map((t) => withSubtaskRollup(t, projectIds))} satisfies TaskList);
  }),
  http.get('*/api/workspaces/:slug/tasks', ({params, request}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const query = TaskListQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) return error('invalid_request', 400);
    const {assignee, project, cycle, status, priority, label, search, sort, limit, cursor} = query.data;
    const sortMode = sort === 'due' ? 'due' : 'default';
    const decoded = cursor !== undefined ? decodeTaskCursor(cursor, sortMode) : null;
    if (cursor !== undefined && !decoded) return error('invalid_request', 400);

    const projectIds = new Set(accessibleMockProjects(access.workspace.id, db.sessionUserId!, access.role).map((p) => p.id));
    let tasks = db.tasks.filter((t) => projectIds.has(t.projectId));
    if (project) tasks = tasks.filter((t) => t.key.startsWith(`${project}-`));
    if (cycle) tasks = tasks.filter((t) => t.cycleId === cycle);
    if (assignee) tasks = tasks.filter((t) => t.assigneeId === (assignee === 'me' ? db.sessionUserId : assignee));
    if (status === 'open') tasks = tasks.filter((t) => isOpenStatus(t.status));
    if (priority) tasks = tasks.filter((t) => t.priority === priority);
    if (label) tasks = tasks.filter((t) => t.labels.includes(label));
    if (search) {
      const q = search.toLowerCase();
      tasks = tasks.filter((t) => t.title.toLowerCase().includes(q) || t.key.toLowerCase().includes(q));
    }

    const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    if (sortMode === 'due') {
      tasks = tasks.toSorted((a, b) => {
        if (a.dueDate !== b.dueDate) {
          if (a.dueDate === null) return 1;
          if (b.dueDate === null) return -1;
          return cmpStr(a.dueDate, b.dueDate);
        }
        return cmpStr(a.id, b.id);
      });
    } else {
      tasks = tasks.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || cmpStr(b.id, a.id));
    }

    if (decoded) {
      if (decoded.sort === 'default') {
        const cursorMs = Date.parse(decoded.v);
        tasks = tasks.filter((t) => {
          const ms = Date.parse(t.createdAt);
          return ms < cursorMs || (ms === cursorMs && t.id < decoded.id);
        });
      } else if (decoded.v === null) {
        tasks = tasks.filter((t) => t.dueDate === null && t.id > decoded.id);
      } else {
        const due = decoded.v;
        tasks = tasks.filter((t) => t.dueDate === null || t.dueDate > due || (t.dueDate === due && t.id > decoded.id));
      }
    }

    if (limit === undefined) {
      return HttpResponse.json({tasks: tasks.map((t) => withSubtaskRollup(t, projectIds))} satisfies TaskList);
    }
    const hasMore = tasks.length > limit;
    const page = hasMore ? tasks.slice(0, limit) : tasks;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeTaskCursor(sortMode === 'due' ? {sort: 'due', v: last.dueDate, id: last.id} : {sort: 'default', v: last.createdAt, id: last.id})
        : null;
    return HttpResponse.json({tasks: page.map((t) => withSubtaskRollup(t, projectIds)), nextCursor} satisfies TaskList);
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/watch', ({params}) => {
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    addMockWatcher(found.task.id, found.userId);
    return HttpResponse.json({watcherIds: watcherIdsFor(found.task.id)} satisfies TaskWatchersResponse);
  }),
  http.delete('*/api/workspaces/:slug/tasks/:key/watch', ({params}) => {
    const found = findTask(params.slug, params.key);
    if (found.response) return found.response;
    const index = db.watchers.findIndex((w) => w.taskId === found.task.id && w.userId === found.userId);
    if (index !== -1) db.watchers.splice(index, 1);
    return HttpResponse.json({watcherIds: watcherIdsFor(found.task.id)} satisfies TaskWatchersResponse);
  }),
  http.post('*/api/workspaces/:slug/tasks/:key/dependencies', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const body = CreateTaskDependencyRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const accessibleProjectIds = new Set(
      accessibleMockProjects(found.workspace.id, found.userId, found.role).map((p) => p.id),
    );
    const target = db.tasks.find((t) => t.key === body.data.targetKey && accessibleProjectIds.has(t.projectId));
    if (!target) return error('task_not_found', 404);
    if (target.id === found.task.id) return error('invalid_request', 400);

    let edgeSource: string;
    let edgeTarget: string;
    let storedType: 'blocks' | 'relates_to';
    if (body.data.type === 'blocks') {
      edgeSource = found.task.id;
      edgeTarget = target.id;
      storedType = 'blocks';
    } else if (body.data.type === 'blocked_by') {
      edgeSource = target.id;
      edgeTarget = found.task.id;
      storedType = 'blocks';
    } else {
      const [a, b] = [found.task.id, target.id].sort();
      edgeSource = a!;
      edgeTarget = b!;
      storedType = 'relates_to';
    }

    if (storedType === 'blocks') {
      const allWorkspaceProjectIds = new Set(db.projects.filter((p) => p.workspaceId === found.workspace.id).map((p) => p.id));
      const workspaceTaskIds = new Set(db.tasks.filter((t) => allWorkspaceProjectIds.has(t.projectId)).map((t) => t.id));
      const adj = new Map<string, string[]>();
      for (const dep of db.dependencies) {
        if (dep.type !== 'blocks' || !workspaceTaskIds.has(dep.sourceTaskId)) continue;
        const list = adj.get(dep.sourceTaskId);
        if (list) list.push(dep.targetTaskId);
        else adj.set(dep.sourceTaskId, [dep.targetTaskId]);
      }
      const visited = new Set<string>([edgeTarget]);
      const queue: string[] = [edgeTarget];
      for (let i = 0; i < queue.length; i++) {
        const cur = queue[i]!;
        if (cur === edgeSource) return error('dependency_cycle', 409);
        const neighbors = adj.get(cur);
        if (!neighbors) continue;
        for (const next of neighbors) {
          if (!visited.has(next)) {
            visited.add(next);
            queue.push(next);
          }
        }
      }
    }

    const exists = db.dependencies.some(
      (d) => d.sourceTaskId === edgeSource && d.targetTaskId === edgeTarget && d.type === storedType,
    );
    if (!exists) {
      db.dependencies.push({
        id: `dep_${nextEntry++}`,
        sourceTaskId: edgeSource,
        targetTaskId: edgeTarget,
        type: storedType,
        createdAt: new Date().toISOString(),
      });
    }
    return HttpResponse.json(dependenciesFor(found.task.id, accessibleProjectIds) satisfies TaskDependencies, {status: 201});
  }),
  http.delete('*/api/workspaces/:slug/tasks/:key/dependencies/:depId', ({params}) => {
    const found = findTask(params.slug, params.key, WORKSPACE_WRITERS);
    if (found.response) return found.response;
    const accessibleProjectIds = new Set(
      accessibleMockProjects(found.workspace.id, found.userId, found.role).map((p) => p.id),
    );
    const index = db.dependencies.findIndex((d) => {
      if (d.id !== params.depId || (d.sourceTaskId !== found.task.id && d.targetTaskId !== found.task.id)) return false;
      const src = db.tasks.find((t) => t.id === d.sourceTaskId);
      const tgt = db.tasks.find((t) => t.id === d.targetTaskId);
      return Boolean(src && tgt && accessibleProjectIds.has(src.projectId) && accessibleProjectIds.has(tgt.projectId));
    });
    if (index === -1) return error('dependency_not_found', 404);
    db.dependencies.splice(index, 1);
    return new HttpResponse(null, {status: 204});
  }),
  http.get('*/api/workspaces/:slug/tasks/:key', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const projectIds = new Set(accessibleMockProjects(access.workspace.id, db.sessionUserId!, access.role).map((p) => p.id));
    const task = db.tasks.find((t) => t.key === params.key && projectIds.has(t.projectId));
    if (!task) return error('task_not_found', 404);
    const byDate = <T extends {createdAt: string}>(a: T, b: T) => a.createdAt.localeCompare(b.createdAt);
    const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    const subtasks = db.tasks
      .filter((t) => t.parentId === task.id)
      .toSorted((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || cmpStr(a.id, b.id))
      .map((s) => withSubtaskRollup(s, projectIds));
    return HttpResponse.json({
      task: withSubtaskRollup(task, projectIds),
      comments: db.comments.filter((c) => c.taskId === task.id).toSorted(byDate),
      activity: db.activity.filter((a) => a.taskId === task.id).toSorted(byDate),
      attachments: db.attachments.filter((a) => a.taskId === task.id),
      watcherIds: watcherIdsFor(task.id),
      subtasks,
      dependencies: dependenciesFor(task.id, projectIds),
    } satisfies TaskDetail);
  }),
  http.delete('*/api/workspaces/:slug/tasks/:key', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const result = deleteTask(access.workspace.id, String(params.key), db.sessionUserId!);
    if ('code' in result) return error(result.code, result.status);
    return new HttpResponse(null, {status: 204});
  }),
];
