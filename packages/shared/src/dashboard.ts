import {z} from 'zod';
import {ProjectKey} from './project';
import {TaskActivity, TaskKey, TaskStatusCategory} from './task';

/** Days the Dashboard looks back over. */
export const DashboardRange = z.enum(['7', '30', '90']);
export type DashboardRange = z.infer<typeof DashboardRange>;

/** Query of `GET /api/workspaces/:slug/dashboard`; the range defaults to 7 days. */
export const DashboardQuery = z.object({range: DashboardRange.default('7')});
export type DashboardQuery = z.input<typeof DashboardQuery>;

const Count = z.number().int().min(0);

/** `GET /api/workspaces/:slug/dashboard`: the workspace's numbers for the Dashboard. */
export const DashboardSummary = z.object({
  range: DashboardRange,
  /** Open: not done or canceled. Overdue: open with a due date before today. Done: done tasks last updated within the range. */
  stats: z.object({open: Count, overdue: Count, doneInRange: Count, activeProjects: Count}),
  /** Tasks per status category, in category order, zero counts included. */
  byStatus: z.array(z.object({category: TaskStatusCategory, count: Count})),
  /** Every project of the workspace by name, with progress as on the Projects list. */
  projects: z.array(z.object({key: ProjectKey, name: z.string(), progress: z.number().int().min(0).max(100)})),
  /** Open tasks per member, most loaded first; `userId: null` (unassigned) last, only when it has tasks. */
  workload: z.array(z.object({userId: z.string().nullable(), name: z.string().nullable(), open: Count})),
  /** The latest task activity within the range, newest first, at most 20. */
  activity: z.array(
    TaskActivity.pick({id: true, type: true, viaAgent: true, createdAt: true}).extend({
      taskKey: TaskKey,
      taskTitle: z.string(),
      actorName: z.string(),
    }),
  ),
});
export type DashboardSummary = z.infer<typeof DashboardSummary>;
