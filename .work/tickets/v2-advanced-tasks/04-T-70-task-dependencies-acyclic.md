# T-70: Acyclic task dependencies (blocks / blocked_by / relates_to)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.2
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/173
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving tasks can be linked with `blocks`/`blocked_by`/`relates_to`, circular blocking chains return `409 dependency_cycle`, and blocked tasks show a badge on Kanban and TaskDetail.
**Step:** close
**Base:** 9ff7494
**Baseline:** green

**What to build:** Add `TaskDependency` (`sourceTaskId`, `targetTaskId`, `type: 'blocks' | 'relates_to'`) with `POST`/`DELETE /api/workspaces/:slug/tasks/:key/dependencies`, rejecting self-links (`400 invalid_request`), cross-workspace links (`404 task_not_found`), and circular blocking chains (`409 dependency_cycle` via transactional reachability check under `Workspace FOR UPDATE`), surfacing `blockedByCount` on `Task` and `dependencies` (`blocks`, `blockedBy`, `relatesTo`) on `TaskDetail`, mirrored in MSW and UI (`en`/`vi`).

- [x] Prisma schema adds `TaskDependency` (`@@unique([sourceTaskId, targetTaskId, type])`, `@@index([targetTaskId])`, `onDelete: Cascade`) and applies cleanly via `prisma db push`
- [x] `POST .../tasks/:key/dependencies` accepts `{targetKey, type: 'blocks' | 'blocked_by' | 'relates_to'}` (normalizing `blocked_by` to a `blocks` edge from target to source), runs a transactional BFS reachability check under `Workspace FOR UPDATE` to reject direct or transitive `blocks` cycles with `409 dependency_cycle`, and `DELETE .../dependencies/:depId` removes the link (`WORKSPACE_WRITERS` enforced)
- [x] `Task` exposes `blockedByCount` (open blocking tasks) and `TaskDetail` exposes `dependencies`; MSW mirrors cycle detection and link CRUD
- [x] `TaskDetail` renders a Dependencies section (add/remove links) and Kanban cards show a "Blocked" indicator when `blockedByCount > 0` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)
- Tier: `full`
- Schema: `prisma db push` + `prisma generate` on local PostgreSQL.
- API (`apps/api/test/tasks.spec.ts`): `POST`/`DELETE .../dependencies` CRUD, `blocked_by` normalization, symmetric `relates_to` deduplication, self-link (`400`), cross-workspace (`404`), direct 2-node & transitive 3-node cycle (`409 dependency_cycle`), Guest role (`403`), `blockedByCount` updating when blocker moves to `done` (single and bulk update), cascade delete on task deletion.
- MSW (`apps/web/src/mocks/handlers/tasks.test.ts`): parity tests for dependency CRUD, BFS cycle rejection (`409`), self-link (`400`), Guest (`403`), `blockedByCount`, cascade delete.
- i18n (`apps/web/src/i18n/messages.test.ts`): `en`/`vi` key parity.
- E2E (`apps/web/e2e/task-detail.spec.ts`): link tasks in TaskDetail, verify Blocked badge on KanbanBoard and TaskDetail, attempt cyclic link and verify error banner, remove dependency and verify badge clears.
- Static checks: `pnpm lint`, `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck`.

## Result
- Goal: Add acyclic task dependencies (`blocks` / `blocked_by` / `relates_to`) with transactional cycle detection, `blockedByCount`, MSW parity, and TaskDetail/Kanban UI (`en`/`vi`).
- Changes:
  - Prisma (`apps/api/prisma/schema.prisma`): added `TaskDependency` model with `@@unique([sourceTaskId, targetTaskId, type])`, `@@index([targetTaskId])`, and `onDelete: Cascade` relations on `Task`; pushed and generated client.
  - Shared (`packages/shared/src/task.ts`): added `TaskDependencyType`, `TaskDependencyItem`, `TaskDependencies`, `CreateTaskDependencyRequest`, `Task.blockedByCount`, and `TaskDetail.dependencies`.
  - API (`apps/api/src/tasks/tasks.controller.ts`, `apps/api/src/tasks/tasks.service.ts`, `apps/api/test/tasks.spec.ts`): added `POST`/`DELETE .../tasks/:key/dependencies` (`WORKSPACE_WRITERS`), `Workspace FOR UPDATE` transactional BFS cycle check (`409 dependency_cycle`), `blocked_by` normalization, symmetric `relates_to` deduplication, `blockedByCount` computation across list/detail/update/bulkUpdate, and realtime `task:updated` emissions for affected tasks.
  - MSW (`apps/web/src/mocks/db.ts`, `apps/web/src/mocks/handlers/tasks.ts`, `apps/web/src/mocks/handlers/tasks.test.ts`): mirrored dependency storage, BFS cycle rejection, `blockedByCount`, and cascade delete.
  - Web UI (`apps/web/src/api/tasks.ts`, `apps/web/src/components/tasks/TaskDetail.tsx`, `apps/web/src/components/projects/KanbanBoard.tsx`, `apps/web/messages/{en,vi}.json`, `apps/web/e2e/task-detail.spec.ts`): added `useAddDependency`/`useDeleteDependency`, `Dependencies` section & header Blocked badge in `TaskDetail`, `Blocked` warning badge on `KanbanBoard` cards, `en`/`vi` strings, and Playwright E2E coverage.
- Verification (`VERIFIED`):
  - `DATABASE_URL=... pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate` -> exit 0
  - `DATABASE_URL=... S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/tasks.spec.ts` -> 7/7 passed
  - `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/tasks.test.ts src/i18n/messages.test.ts` -> 13/13 passed
  - `pnpm lint` -> exit 0 (0 errors)
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exit 0
  - `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` -> 13/13 passed
- Applied: `implement-ticket` (steps 0–4), `skip: review: handled by coordinator`, `skip: deliver: handled by coordinator`.
