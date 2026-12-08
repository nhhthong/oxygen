import {z} from 'zod';
import type {WorkspaceRole} from './workspace';

/** Calendar date, `YYYY-MM-DD`. */
export const DateOnly = z.iso.date();

export const ProjectStatus = z.enum(['active', 'paused', 'completed', 'archived']);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

export const ProjectVisibility = z.enum(['workspace', 'private']);
export type ProjectVisibility = z.infer<typeof ProjectVisibility>;

/**
 * D-13: Only Workspace Owners have implicit access to `private` projects;
 * Workspace Admins, Members, and Guests require explicit `ProjectMember` membership.
 */
export function canAccessProject(
  visibility: ProjectVisibility | undefined,
  workspaceRole: WorkspaceRole,
  isProjectMember: boolean,
): boolean {
  if (visibility !== 'private') return true;
  return workspaceRole === 'owner' || isProjectMember;
}

/** Task key prefix, e.g. `OXY` in `OXY-123`. */
export const ProjectKey = z.string().regex(/^[A-Z][A-Z0-9]{1,9}$/);

/** The project's colour; its key is shown on that colour as the project's icon. */
export const ProjectColor = z.enum(['blue', 'cyan', 'green', 'orange', 'pink', 'purple', 'red', 'teal', 'yellow']);
export type ProjectColor = z.infer<typeof ProjectColor>;

export const Project = z.object({
  id: z.string(),
  key: ProjectKey,
  name: z.string().min(1).max(80),
  status: ProjectStatus,
  visibility: ProjectVisibility.optional(),
  color: ProjectColor,
  description: z.string().max(2000),
  leadId: z.string().nullable(),
  /** From the project-member table; required for access when `visibility === 'private'` (except Owners per D-13). */
  memberIds: z.array(z.string()),
  startDate: DateOnly.nullable(),
  endDate: DateOnly.nullable(),
});
export type Project = z.infer<typeof Project>;

/** A project with the numbers the Projects list shows. */
export const ProjectSummary = Project.extend({
  /** Done tasks as a whole percent of all tasks except canceled ones; 0 without tasks. */
  progress: z.number().int().min(0).max(100),
  openTasks: z.number().int().min(0),
});
export type ProjectSummary = z.infer<typeof ProjectSummary>;

export const ProjectList = z.object({projects: z.array(ProjectSummary)});
export type ProjectList = z.infer<typeof ProjectList>;

/** A project member returned by `GET`/`POST /api/workspaces/:slug/projects/:key/members`. */
export const ProjectMemberSummary = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable().optional(),
  workspaceRole: z.enum(['owner', 'admin', 'member', 'guest']),
});
export type ProjectMemberSummary = z.infer<typeof ProjectMemberSummary>;

export const ProjectMemberList = z.object({members: z.array(ProjectMemberSummary)});
export type ProjectMemberList = z.infer<typeof ProjectMemberList>;

/** Body of `POST /api/workspaces/:slug/projects/:key/members`. */
export const AddProjectMemberRequest = z.object({
  userId: z.string().min(1),
});
export type AddProjectMemberRequest = z.infer<typeof AddProjectMemberRequest>;

/**
 * `POST /api/workspaces/:slug/projects`: answers the new project's `ProjectSummary` (201), or 409 `project_key_taken`.
 * The project starts active, with the default statuses, the creator as lead and member, and the first colour no
 * other project of the workspace uses.
 */
export const CreateProjectRequest = z.object({
  name: z.string().trim().min(1).max(80),
  key: ProjectKey,
  description: z.string().trim().max(2000).default(''),
  visibility: ProjectVisibility.optional(),
});
export type CreateProjectRequest = z.input<typeof CreateProjectRequest>;

/**
 * `PATCH /api/workspaces/:slug/projects/:key`: answers the updated `ProjectSummary` (200),
 * or 400 `invalid_lead`, 403 `forbidden`, 404 `project_not_found`. `key` is immutable.
 */
export const UpdateProjectRequest = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(2000).optional(),
    status: ProjectStatus.optional(),
    visibility: ProjectVisibility.optional(),
    color: ProjectColor.optional(),
    leadId: z.string().nullable().optional(),
    startDate: DateOnly.nullable().optional(),
    endDate: DateOnly.nullable().optional(),
  })
  .refine((d) => !d.startDate || !d.endDate || d.startDate <= d.endDate, {
    path: ['endDate'],
    message: 'endDate must be on or after startDate',
  });
export type UpdateProjectRequest = z.infer<typeof UpdateProjectRequest>;
