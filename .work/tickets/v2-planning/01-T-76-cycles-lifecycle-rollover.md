# T-76: Cycles (Sprints) lifecycle, task assignment, and rollover

**Type:** feature
**Parent:** v2-planning
**Requirements:** R16.1
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/188
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/cycle.ts, packages/shared/src/task.ts, packages/shared/src/index.ts, apps/api/src/cycles/cycles.module.ts, apps/api/src/cycles/cycles.controller.ts, apps/api/src/cycles/cycles.service.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/app.module.ts, apps/api/test/cycles.spec.ts, apps/web/src/api/cycles.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/cycles.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/mocks/handlers/cycles.test.ts, apps/web/src/components/projects/CyclesView.tsx, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/cycles.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- cycles.spec.ts`, `pnpm --filter @oxygen-pm/web test -- cycles.test.ts messages.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/cycles.spec.ts` pass, proving time-boxed Cycles can be created, updated, assigned tasks, and completed with atomic rollover of incomplete tasks.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add Prisma `Cycle` (`upcoming | active | completed`, `startDate`, `endDate`, `projectId`) and nullable `Task.cycleId` (`onDelete: SetNull`), shared Zod contracts, `CyclesModule` (`GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/projects/:key/cycles`, `POST .../cycles/:cycleId/complete` with atomic rollover of incomplete tasks to a target cycle or backlog, enforcing `D-13` private-project access), `cycleId` support on `TasksService`, MSW parity, and Cycles UI (`?view=cycles` + `TaskDetail` cycle selector, `en`/`vi`).

- [ ] Prisma schema adds `Cycle` (`@@index([projectId, status])`, `onDelete: Cascade`) and nullable `Task.cycleId` (`@@index([cycleId])`, `onDelete: SetNull`), applied cleanly via `prisma db push`
- [ ] Shared `packages/shared/src/cycle.ts` defines `CycleStatus`, `Cycle`, `CycleList`, `CreateCycleRequest`, `UpdateCycleRequest`, `CompleteCycleRequest`; `Task` / `CreateTaskRequest` / `UpdateTaskRequest` / `TasksQuery` accept optional nullable `cycleId`
- [ ] API exposes `GET`/`POST`/`PATCH`/`DELETE .../projects/:key/cycles` and `POST .../cycles/:cycleId/complete` (rolling non-done tasks to `rolloverCycleId` or `null` inside `Project FOR UPDATE` transaction, rejecting cross-project cycles with `400 invalid_cycle` and enforcing `D-13` private-project `404`), mirrored in MSW
- [ ] Project view (`?view=cycles`) and `TaskDetail` support creating/completing cycles, rolling over incomplete tasks, and assigning tasks to cycles (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
