import {z} from 'zod';
import {ProjectKey} from './project';

export const CycleStatus = z.enum(['upcoming', 'active', 'completed']);
export type CycleStatus = z.infer<typeof CycleStatus>;

export const Cycle = z.object({
  id: z.string(),
  projectId: z.string(),
  projectKey: ProjectKey,
  name: z.string().min(1).max(120),
  description: z.string().nullable(),
  startDate: z.iso.datetime(),
  endDate: z.iso.datetime(),
  status: CycleStatus,
  taskCount: z.number().int().min(0),
  doneTaskCount: z.number().int().min(0),
  totalEstimate: z.number().int().min(0),
  doneEstimate: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Cycle = z.infer<typeof Cycle>;

export const CycleList = z.object({
  cycles: z.array(Cycle),
});
export type CycleList = z.infer<typeof CycleList>;

export const CreateCycleRequest = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().max(2000).nullable().optional(),
    startDate: z.iso.datetime(),
    endDate: z.iso.datetime(),
    status: CycleStatus.optional(),
  })
  .refine((d) => Date.parse(d.endDate) >= Date.parse(d.startDate), {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });
export type CreateCycleRequest = z.infer<typeof CreateCycleRequest>;

export const UpdateCycleRequest = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().max(2000).nullable().optional(),
    startDate: z.iso.datetime().optional(),
    endDate: z.iso.datetime().optional(),
    status: CycleStatus.optional(),
  })
  .refine(
    (d) =>
      d.name !== undefined ||
      d.description !== undefined ||
      d.startDate !== undefined ||
      d.endDate !== undefined ||
      d.status !== undefined,
    {message: 'Nothing to change'},
  )
  .refine((d) => !d.startDate || !d.endDate || Date.parse(d.endDate) >= Date.parse(d.startDate), {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });
export type UpdateCycleRequest = z.infer<typeof UpdateCycleRequest>;

export const CompleteCycleRequest = z.object({
  rolloverCycleId: z
    .string()
    .min(1)
    .refine((s) => !s.includes('\0'))
    .nullable()
    .optional(),
});
export type CompleteCycleRequest = z.infer<typeof CompleteCycleRequest>;

export const CompleteCycleResponse = z.object({
  cycle: Cycle,
  rolledOverCount: z.number().int().min(0),
});
export type CompleteCycleResponse = z.infer<typeof CompleteCycleResponse>;

export const CycleBurndownPoint = z.object({
  date: z.string(),
  ideal: z.number(),
  remaining: z.number(),
  scope: z.number(),
});
export type CycleBurndownPoint = z.infer<typeof CycleBurndownPoint>;

export const CycleVelocityPoint = z.object({
  cycleId: z.string(),
  name: z.string(),
  completedTasks: z.number().int().min(0),
  totalTasks: z.number().int().min(0),
  completedEstimate: z.number().int().min(0),
  totalEstimate: z.number().int().min(0),
});
export type CycleVelocityPoint = z.infer<typeof CycleVelocityPoint>;

export const CycleAnalytics = z.object({
  cycleId: z.string(),
  totalTasks: z.number().int().min(0),
  completedTasks: z.number().int().min(0),
  totalEstimate: z.number().int().min(0),
  completedEstimate: z.number().int().min(0),
  burndown: z.array(CycleBurndownPoint),
  velocity: z.array(CycleVelocityPoint),
});
export type CycleAnalytics = z.infer<typeof CycleAnalytics>;

