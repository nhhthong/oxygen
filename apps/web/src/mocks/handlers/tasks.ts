import {TaskListQuery, isOpenStatus, type ApiErrorBody, type TaskDetail, type TaskList} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

export const taskHandlers = [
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
