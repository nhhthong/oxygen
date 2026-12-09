import {
  CompleteCycleRequest,
  CreateCycleRequest,
  UpdateCycleRequest,
  WORKSPACE_WRITERS,
  type ApiErrorBody,
  type CompleteCycleResponse,
  type Cycle,
  type CycleAnalytics,
  type CycleBurndownPoint,
  type CycleList,
  type CycleVelocityPoint,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, type MockCycle, type MockProject} from '../db';
import {canAccessMockProject, workspaceAccess} from './access';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});

let nextCycle = 1;

function findAccessibleProject(
  workspaceId: string,
  key: unknown,
  userId: string,
  role: WorkspaceRole,
): MockProject | null {
  if (typeof key !== 'string' || key.includes('\0')) return null;
  const project = db.projects.find((p) => p.workspaceId === workspaceId && p.key === key);
  if (!project || !canAccessMockProject(project, userId, role)) return null;
  return project;
}

export function toCycleDto(cycle: MockCycle, projectKey: string): Cycle {
  const tasks = db.tasks.filter((t) => t.cycleId === cycle.id);
  const doneTasks = tasks.filter((t) => t.status.category === 'done');
  const totalEstimate = tasks.reduce((sum, t) => sum + (t.estimate ?? 0), 0);
  const doneEstimate = doneTasks.reduce((sum, t) => sum + (t.estimate ?? 0), 0);
  return {
    id: cycle.id,
    projectId: cycle.projectId,
    projectKey,
    name: cycle.name,
    description: cycle.description,
    startDate: cycle.startDate,
    endDate: cycle.endDate,
    status: cycle.status,
    taskCount: tasks.length,
    doneTaskCount: doneTasks.length,
    totalEstimate,
    doneEstimate,
    createdAt: cycle.createdAt,
    updatedAt: cycle.updatedAt,
  };
}

export const cycleHandlers = [
  http.get('*/api/workspaces/:slug/projects/:key/cycles', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const cycles = db.cycles
      .filter((c) => c.projectId === project.id)
      .toSorted((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate) || Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((c) => toCycleDto(c, project.key));
    return HttpResponse.json({cycles} satisfies CycleList);
  }),

  http.get('*/api/workspaces/:slug/projects/:key/cycles/:cycleId/analytics', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug);
    if ('code' in access) return error(access.code, access.status);
    const cycleId = params.cycleId;
    if (typeof cycleId !== 'string' || cycleId.includes('\0')) return error('cycle_not_found', 404);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const cycle = db.cycles.find((c) => c.id === cycleId && c.projectId === project.id);
    if (!cycle) return error('cycle_not_found', 404);

    const tasks = db.tasks.filter((t) => t.cycleId === cycle.id);
    let completedTasks = 0;
    let totalEstimate = 0;
    let completedEstimate = 0;
    for (const task of tasks) {
      const est = task.estimate ?? 0;
      totalEstimate += est;
      if (task.status.category === 'done') {
        completedTasks += 1;
        completedEstimate += est;
      }
    }

    const burndown = buildBurndown(
      new Date(cycle.startDate),
      new Date(cycle.endDate),
      tasks.map((t) => ({
        createdAtMs: Date.parse(t.createdAt),
        updatedAtMs: Date.parse(t.updatedAt),
        isDone: t.status.category === 'done',
      })),
    );

    const recentCycles = db.cycles
      .filter((c) => c.projectId === project.id)
      .toSorted((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate) || Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 6)
      .reverse();

    const velocity: CycleVelocityPoint[] = recentCycles.map((c) => {
      const dto = toCycleDto(c, project.key);
      return {
        cycleId: c.id,
        name: c.name,
        completedTasks: dto.doneTaskCount,
        totalTasks: dto.taskCount,
        completedEstimate: dto.doneEstimate,
        totalEstimate: dto.totalEstimate,
      };
    });

    return HttpResponse.json({
      cycleId: cycle.id,
      totalTasks: tasks.length,
      completedTasks,
      totalEstimate,
      completedEstimate,
      burndown,
      velocity,
    } satisfies CycleAnalytics);
  }),

  http.post('*/api/workspaces/:slug/projects/:key/cycles', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = CreateCycleRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const now = new Date().toISOString();
    const created: MockCycle = {
      id: `cyc_new_${nextCycle++}`,
      projectId: project.id,
      name: body.data.name,
      description: body.data.description ?? null,
      startDate: body.data.startDate,
      endDate: body.data.endDate,
      status: body.data.status ?? 'upcoming',
      createdAt: now,
      updatedAt: now,
    };
    db.cycles.push(created);
    return HttpResponse.json(toCycleDto(created, project.key) satisfies Cycle, {status: 201});
  }),

  http.post('*/api/workspaces/:slug/projects/:key/cycles/:cycleId/complete', async ({params, request}) => {
    const raw = await request.json().catch(() => ({}));
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = CompleteCycleRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const cycleId = params.cycleId;
    if (typeof cycleId !== 'string' || cycleId.includes('\0')) return error('cycle_not_found', 404);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const cycle = db.cycles.find((c) => c.id === cycleId && c.projectId === project.id);
    if (!cycle) return error('cycle_not_found', 404);

    const targetCycleId = body.data.rolloverCycleId ?? null;
    if (targetCycleId !== null) {
      if (targetCycleId === cycle.id) return error('invalid_cycle', 400);
      const target = db.cycles.find((c) => c.id === targetCycleId && c.projectId === project.id);
      if (!target) return error('invalid_cycle', 400);
    }

    const now = new Date().toISOString();
    cycle.status = 'completed';
    cycle.updatedAt = now;
    let rolledOverCount = 0;
    for (const task of db.tasks) {
      if (task.cycleId === cycle.id && task.status.category !== 'done') {
        task.cycleId = targetCycleId;
        task.updatedAt = now;
        rolledOverCount += 1;
      }
    }
    return HttpResponse.json({
      cycle: toCycleDto(cycle, project.key),
      rolledOverCount,
    } satisfies CompleteCycleResponse);
  }),

  http.patch('*/api/workspaces/:slug/projects/:key/cycles/:cycleId', async ({params, request}) => {
    const raw = await request.json().catch(() => null);
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const body = UpdateCycleRequest.safeParse(raw);
    if (!body.success) return error('invalid_request', 400);
    const cycleId = params.cycleId;
    if (typeof cycleId !== 'string' || cycleId.includes('\0')) return error('cycle_not_found', 404);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const cycle = db.cycles.find((c) => c.id === cycleId && c.projectId === project.id);
    if (!cycle) return error('cycle_not_found', 404);

    const nextStart = body.data.startDate ?? cycle.startDate;
    const nextEnd = body.data.endDate ?? cycle.endDate;
    if (Date.parse(nextEnd) < Date.parse(nextStart)) {
      return error('invalid_request', 400);
    }
    if (body.data.name !== undefined) cycle.name = body.data.name;
    if (body.data.description !== undefined) cycle.description = body.data.description;
    if (body.data.startDate !== undefined) cycle.startDate = body.data.startDate;
    if (body.data.endDate !== undefined) cycle.endDate = body.data.endDate;
    if (body.data.status !== undefined) cycle.status = body.data.status;
    cycle.updatedAt = new Date().toISOString();
    return HttpResponse.json(toCycleDto(cycle, project.key) satisfies Cycle);
  }),

  http.delete('*/api/workspaces/:slug/projects/:key/cycles/:cycleId', ({params}) => {
    const access = workspaceAccess(db.sessionUserId, params.slug, WORKSPACE_WRITERS);
    if ('code' in access) return error(access.code, access.status);
    const cycleId = params.cycleId;
    if (typeof cycleId !== 'string' || cycleId.includes('\0')) return error('cycle_not_found', 404);
    const project = findAccessibleProject(access.workspace.id, params.key, db.sessionUserId!, access.role);
    if (!project) return error('project_not_found', 404);
    const index = db.cycles.findIndex((c) => c.id === cycleId && c.projectId === project.id);
    if (index === -1) return error('cycle_not_found', 404);
    db.cycles.splice(index, 1);
    for (const task of db.tasks) {
      if (task.cycleId === cycleId) {
        task.cycleId = null;
      }
    }
    return new HttpResponse(null, {status: 204});
  }),
];

const MS_PER_DAY = 86_400_000;
const MAX_BURNDOWN_POINTS = 60;

function buildBurndown(
  startDate: Date,
  endDate: Date,
  tasks: {createdAtMs: number; updatedAtMs: number; isDone: boolean}[],
): CycleBurndownPoint[] {
  const startDayMs = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const endDayMs = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  const totalDays = Math.max(1, Math.floor((endDayMs - startDayMs) / MS_PER_DAY) + 1);
  const pointCount = Math.min(totalDays, MAX_BURNDOWN_POINTS);
  const initialScope = tasks.length;
  const points: CycleBurndownPoint[] = [];

  for (let i = 0; i < pointCount; i++) {
    const dayOffset =
      totalDays <= MAX_BURNDOWN_POINTS ? i : Math.round((i * (totalDays - 1)) / (pointCount - 1));
    const dayMs = startDayMs + dayOffset * MS_PER_DAY;
    const dayEndMs = dayMs + MS_PER_DAY - 1;
    const date = new Date(dayMs).toISOString().slice(0, 10);
    const ideal = pointCount === 1 ? 0 : Number((initialScope * (1 - i / (pointCount - 1))).toFixed(2));
    let scope = 0;
    let remaining = 0;
    for (const t of tasks) {
      if (t.createdAtMs <= dayEndMs) {
        scope += 1;
        if (!(t.isDone && t.updatedAtMs <= dayEndMs)) {
          remaining += 1;
        }
      }
    }
    points.push({date, ideal, remaining, scope});
  }

  return points;
}
