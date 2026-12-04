import {z} from 'zod';
import {TaskStatusCategory} from './task';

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
});
export type DashboardSummary = z.infer<typeof DashboardSummary>;
