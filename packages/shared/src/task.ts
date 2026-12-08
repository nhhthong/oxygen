import {z} from 'zod';
import {DateOnly, ProjectKey, ProjectSummary} from './project';
import type {WorkspaceRole} from './workspace';

/** D-11: Owners and Admins delete any task; a Member only a task they created; a Guest none. */
export function canDeleteTask(role: WorkspaceRole, userId: string, creatorId: string): boolean {
  return role === 'owner' || role === 'admin' || (role === 'member' && creatorId === userId);
}

/** Owners and Admins edit/delete any comment; a Member only their own; a Guest none. */
export function canManageComment(role: WorkspaceRole, userId: string, authorId: string): boolean {
  return role === 'owner' || role === 'admin' || (role === 'member' && authorId === userId);
}

/** Owners and Admins delete any attachment; a Member only one they uploaded; a Guest none. */
export function canDeleteAttachment(role: WorkspaceRole, userId: string, uploaderId: string): boolean {
  return role === 'owner' || role === 'admin' || (role === 'member' && uploaderId === userId);
}

/** Where a status sits in the flow; "open" means not done and not canceled. */
export const TaskStatusCategory = z.enum(['backlog', 'unstarted', 'started', 'done', 'canceled']);
export type TaskStatusCategory = z.infer<typeof TaskStatusCategory>;

/** A status of one project. Each project defines its own; new projects get the default set. */
export const TaskStatus = z.object({
  id: z.string(),
  name: z.string().min(1).max(40),
  category: TaskStatusCategory,
});
export type TaskStatus = z.infer<typeof TaskStatus>;

export const CreateProjectStatusRequest = z.object({
  name: z.string().trim().min(1).max(40),
  category: TaskStatusCategory,
});
export type CreateProjectStatusRequest = z.infer<typeof CreateProjectStatusRequest>;

export const UpdateProjectStatusRequest = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    category: TaskStatusCategory.optional(),
  })
  .refine((r) => r.name !== undefined || r.category !== undefined, {message: 'Nothing to change'});
export type UpdateProjectStatusRequest = z.infer<typeof UpdateProjectStatusRequest>;

export const ReorderProjectStatusesRequest = z.object({
  statusIds: z.array(z.string().min(1)).min(1),
});
export type ReorderProjectStatusesRequest = z.infer<typeof ReorderProjectStatusesRequest>;

export const DeleteProjectStatusQuery = z.object({
  replacementStatusId: z.string().min(1).optional(),
});
export type DeleteProjectStatusQuery = z.infer<typeof DeleteProjectStatusQuery>;

export const ProjectStatusListResponse = z.object({
  statuses: z.array(TaskStatus),
});
export type ProjectStatusListResponse = z.infer<typeof ProjectStatusListResponse>;

/** Derives a lowercase URL-safe status slug, deduplicating with `-2`, `-3`, ... against existing slugs. */
export function slugifyStatusName(name: string, existing: Iterable<string>): string {
  const base =
    name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'status';
  const used = new Set(existing);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export const DEFAULT_TASK_STATUSES: readonly TaskStatus[] = [
  {id: 'backlog', name: 'Backlog', category: 'backlog'},
  {id: 'todo', name: 'Todo', category: 'unstarted'},
  {id: 'in_progress', name: 'In Progress', category: 'started'},
  {id: 'in_review', name: 'In Review', category: 'started'},
  {id: 'done', name: 'Done', category: 'done'},
  {id: 'canceled', name: 'Canceled', category: 'canceled'},
];

export const isOpenStatus = (status: TaskStatus) => status.category !== 'done' && status.category !== 'canceled';

export const TaskPriority = z.enum(['none', 'low', 'medium', 'high', 'urgent']);
export type TaskPriority = z.infer<typeof TaskPriority>;

/** `OXY-123`: the project key, a dash, a number. */
export const TaskKey = z.string().refine((key) => {
  const match = /^(.+)-([1-9]\d*)$/.exec(key);
  return match !== null && ProjectKey.safeParse(match[1]).success;
});

export const TaskEstimate = z.number().int().min(0).max(1000);
export type TaskEstimate = z.infer<typeof TaskEstimate>;

export const Task = z.object({
  id: z.string(),
  key: TaskKey,
  projectId: z.string(),
  parentId: z.string().nullable().optional(),
  cycleId: z.string().nullable().optional(),
  title: z.string().min(1).max(200),
  /** Rich text as Markdown. */
  description: z.string(),
  status: TaskStatus,
  priority: TaskPriority,
  assigneeId: z.string().nullable(),
  dueDate: DateOnly.nullable(),
  estimate: TaskEstimate.nullable().optional(),
  labels: z.array(z.string()),
  subtaskCount: z.number().int().min(0).optional(),
  subtaskDoneCount: z.number().int().min(0).optional(),
  blockedByCount: z.number().int().min(0).optional(),
  creatorId: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Task = z.infer<typeof Task>;

export const TaskComment = z.object({
  id: z.string(),
  taskId: z.string(),
  authorId: z.string(),
  body: z.string().min(1),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime().nullable().optional(),
});
export type TaskComment = z.infer<typeof TaskComment>;

/** One entry in a task's history. `viaAgent` marks changes made through MCP. */
export const TaskActivity = z.object({
  id: z.string(),
  taskId: z.string(),
  actorId: z.string(),
  type: z.enum(['created', 'status_changed', 'assigned', 'commented']),
  viaAgent: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type TaskActivity = z.infer<typeof TaskActivity>;

/** Query of `GET /api/workspaces/:slug/tasks`; `assignee=me` means the signed-in user. */
export const TaskListQuery = z.object({
  assignee: z.string().optional(),
  /** Project key. */
  project: ProjectKey.optional(),
  cycle: z.string().min(1).optional(),
  status: z.enum(['open', 'all']).optional(),
  priority: TaskPriority.optional(),
  label: z.string().min(1).optional(),
  search: z.string().trim().min(1).optional(),
  sort: z.enum(['due']).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  cursor: z.string().min(1).max(256).optional(),
});
export type TaskListQuery = z.infer<typeof TaskListQuery>;

export const TaskList = z.object({
  tasks: z.array(Task),
  nextCursor: z.string().nullable().optional(),
});
export type TaskList = z.infer<typeof TaskList>;

const CursorId = z.string().min(1).refine((s) => !s.includes('\0'));
const DefaultTaskCursor = z.object({sort: z.literal('default'), v: z.iso.datetime(), id: CursorId});
const DueTaskCursor = z.object({sort: z.literal('due'), v: DateOnly.nullable(), id: CursorId});
const TaskCursorSchema = z.discriminatedUnion('sort', [DefaultTaskCursor, DueTaskCursor]);
export type TaskCursor = z.infer<typeof TaskCursorSchema>;

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  } catch {
    return null;
  }
}

export function encodeTaskCursor(cursor: TaskCursor): string {
  return toBase64Url(JSON.stringify(cursor));
}

export function decodeTaskCursor(raw: string, expectedSort: TaskCursor['sort']): TaskCursor | null {
  const text = fromBase64Url(raw);
  if (!text) return null;
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    return null;
  }
  const result = TaskCursorSchema.safeParse(parsedJson);
  if (!result.success || result.data.sort !== expectedSort) return null;
  return result.data;
}

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export const TaskAttachment = z.object({
  id: z.string(),
  taskId: z.string(),
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1).max(127),
  sizeBytes: z.number().int().min(1).max(MAX_ATTACHMENT_BYTES),
  uploaderId: z.string(),
  /** Absolute (S3) or relative to the app's origin (local storage). */
  downloadUrl: z.string().min(1).optional(),
  createdAt: z.iso.datetime(),
});
export type TaskAttachment = z.infer<typeof TaskAttachment>;

export const PresignAttachmentRequest = z.object({
  filename: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(127),
  sizeBytes: z.number().int().min(1).max(MAX_ATTACHMENT_BYTES),
});
export type PresignAttachmentRequest = z.infer<typeof PresignAttachmentRequest>;

export const PresignAttachmentResponse = z.object({
  objectKey: z.string(),
  uploadUrl: z.string().min(1),
});
export type PresignAttachmentResponse = z.infer<typeof PresignAttachmentResponse>;

export const ConfirmAttachmentRequest = PresignAttachmentRequest.extend({
  objectKey: z.string().min(1),
});
export type ConfirmAttachmentRequest = z.infer<typeof ConfirmAttachmentRequest>;

export const TaskDependencyType = z.enum(['blocks', 'blocked_by', 'relates_to']);
export type TaskDependencyType = z.infer<typeof TaskDependencyType>;

export const TaskDependencyItem = z.object({
  id: z.string(),
  taskId: z.string(),
  key: TaskKey,
  title: z.string(),
  status: TaskStatus,
});
export type TaskDependencyItem = z.infer<typeof TaskDependencyItem>;

export const TaskDependencies = z.object({
  blocks: z.array(TaskDependencyItem),
  blockedBy: z.array(TaskDependencyItem),
  relatesTo: z.array(TaskDependencyItem),
});
export type TaskDependencies = z.infer<typeof TaskDependencies>;

export const CreateTaskDependencyRequest = z.object({
  targetKey: z
    .string()
    .trim()
    .min(1)
    .refine((s) => !s.includes('\0')),
  type: TaskDependencyType,
});
export type CreateTaskDependencyRequest = z.infer<typeof CreateTaskDependencyRequest>;

/** `GET /api/workspaces/:slug/tasks/:key`: a task with its comments and history, oldest first. */
export const TaskDetail = z.object({
  task: Task,
  comments: z.array(TaskComment),
  activity: z.array(TaskActivity),
  attachments: z.array(TaskAttachment).optional(),
  watcherIds: z.array(z.string()).default([]),
  subtasks: z.array(Task).default([]),
  dependencies: TaskDependencies.default({blocks: [], blockedBy: [], relatesTo: []}),
});
export type TaskDetail = z.infer<typeof TaskDetail>;

/** `POST`/`DELETE /api/workspaces/:slug/tasks/:key/watch`: current watcher user IDs for the task. */
export const TaskWatchersResponse = z.object({
  watcherIds: z.array(z.string()),
});
export type TaskWatchersResponse = z.infer<typeof TaskWatchersResponse>;

/** `GET /api/workspaces/:slug/projects/:key`: the project and its statuses in board order. */
export const ProjectDetail = z.object({project: ProjectSummary, statuses: z.array(TaskStatus)});
export type ProjectDetail = z.infer<typeof ProjectDetail>;

/**
 * `PATCH /api/workspaces/:slug/tasks`: set the status or assignee of several tasks at once; answers the updated tasks.
 * `statusId` names a status of each task's own project; `assigneeId: null` unassigns.
 */
export const BulkUpdateTasksRequest = z
  .object({
    taskIds: z.array(z.string()).min(1).max(500),
    statusId: z.string().optional(),
    assigneeId: z.string().nullable().optional(),
  })
  .refine((r) => r.statusId !== undefined || r.assigneeId !== undefined, {message: 'Nothing to change'});
export type BulkUpdateTasksRequest = z.infer<typeof BulkUpdateTasksRequest>;

/**
 * `POST /api/workspaces/:slug/tasks`: answers the new `Task` (201). It gets the next key of its project and the
 * project's first `unstarted` status (Todo by default).
 */
export const CreateTaskRequest = z.object({
  projectId: z.string(),
  parentId: z.string().min(1).refine((s) => !s.includes('\0')).nullable().optional(),
  cycleId: z.string().min(1).refine((s) => !s.includes('\0')).nullable().optional(),
  title: z.string().trim().min(1).max(200),
  priority: TaskPriority.default('none'),
  assigneeId: z.string().nullable().default(null),
  estimate: TaskEstimate.nullable().optional(),
});
export type CreateTaskRequest = z.input<typeof CreateTaskRequest>;

export const UpdateTaskRequest = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(20000).optional(),
  statusId: z.string().optional(),
  priority: TaskPriority.optional(),
  assigneeId: z.string().nullable().optional(),
  dueDate: DateOnly.nullable().optional(),
  estimate: TaskEstimate.nullable().optional(),
  cycleId: z.string().min(1).refine((s) => !s.includes('\0')).nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});
export type UpdateTaskRequest = z.infer<typeof UpdateTaskRequest>;

export const CreateCommentRequest = z.object({
  body: z.string().trim().min(1).max(5000),
});
export type CreateCommentRequest = z.infer<typeof CreateCommentRequest>;

export const UpdateCommentRequest = z.object({
  body: z.string().trim().min(1).max(5000),
});
export type UpdateCommentRequest = z.infer<typeof UpdateCommentRequest>;
