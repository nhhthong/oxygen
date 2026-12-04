import {z} from 'zod';

/** Calendar date, `YYYY-MM-DD`. */
export const DateOnly = z.iso.date();

export const ProjectStatus = z.enum(['active', 'paused', 'completed', 'archived']);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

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
  color: ProjectColor,
  description: z.string().max(2000),
  leadId: z.string().nullable(),
  /** From the project-member table; every workspace member can still see every project. */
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

/**
 * `POST /api/workspaces/:slug/projects`: answers the new project's `ProjectSummary` (201), or 409 `project_key_taken`.
 * The project starts active, with the default statuses, the creator as lead and member, and the first colour no
 * other project of the workspace uses.
 */
export const CreateProjectRequest = z.object({
  name: z.string().trim().min(1).max(80),
  key: ProjectKey,
  description: z.string().trim().max(2000).default(''),
});
export type CreateProjectRequest = z.input<typeof CreateProjectRequest>;
