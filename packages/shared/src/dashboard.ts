import {z} from 'zod';
import {TaskStatusCategory} from './task';

/** `GET /api/workspaces/:slug/dashboard`: the workspace's numbers for the Dashboard. */
export const DashboardSummary = z.object({
  /** Tasks per status category, in category order, zero counts included. */
  byStatus: z.array(z.object({category: TaskStatusCategory, count: z.number().int().min(0)})),
});
export type DashboardSummary = z.infer<typeof DashboardSummary>;
