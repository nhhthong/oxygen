import {z} from 'zod';

export const ProjectStatus = z.enum(['active', 'paused', 'completed', 'archived']);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

/** Task key prefix, e.g. `OXY` in `OXY-123`. */
export const ProjectKey = z.string().regex(/^[A-Z][A-Z0-9]{1,9}$/);

/** Fields used so far; the work-tracking epic adds the rest (lead, members, dates). */
export const Project = z.object({
  id: z.string(),
  key: ProjectKey,
  name: z.string().min(1).max(80),
  status: ProjectStatus,
});
export type Project = z.infer<typeof Project>;
