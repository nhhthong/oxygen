import {TaskListQuery, isOpenStatus, type ApiErrorBody, type TaskList} from '@oxygen-pm/shared';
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
    const {assignee, status, sort, limit} = query.data;

    const projectIds = new Set(db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.id));
    let tasks = db.tasks.filter((t) => projectIds.has(t.projectId));
    if (assignee) tasks = tasks.filter((t) => t.assigneeId === (assignee === 'me' ? userId : assignee));
    if (status === 'open') tasks = tasks.filter((t) => isOpenStatus(t.status));
    // Nearest due first; tasks without a due date go last.
    if (sort === 'due') tasks = tasks.toSorted((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
    return HttpResponse.json({tasks: tasks.slice(0, limit)} satisfies TaskList);
  }),
];
