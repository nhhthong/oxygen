# T-70: Acyclic task dependencies (blocks / blocked_by / relates_to)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.2
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/173
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving tasks can be linked with `blocks`/`blocked_by`/`relates_to`, circular blocking chains return `409 dependency_cycle`, and blocked tasks show a badge on Kanban and TaskDetail.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add `TaskDependency` (`sourceTaskId`, `targetTaskId`, `type: 'blocks' | 'relates_to'`) with `POST`/`DELETE /api/workspaces/:slug/tasks/:key/dependencies`, rejecting self-links (`400 invalid_request`), cross-workspace links (`404 task_not_found`), and circular blocking chains (`409 dependency_cycle` via transactional reachability check under `Workspace FOR UPDATE`), surfacing `blockedByCount` on `Task` and `dependencies` (`blocks`, `blockedBy`, `relatesTo`) on `TaskDetail`, mirrored in MSW and UI (`en`/`vi`).

- [ ] Prisma schema adds `TaskDependency` (`@@unique([sourceTaskId, targetTaskId, type])`, `@@index([targetTaskId])`, `onDelete: Cascade`) and applies cleanly via `prisma db push`
- [ ] `POST .../tasks/:key/dependencies` accepts `{targetKey, type: 'blocks' | 'blocked_by' | 'relates_to'}` (normalizing `blocked_by` to a `blocks` edge from target to source), runs a transactional BFS reachability check under `Workspace FOR UPDATE` to reject direct or transitive `blocks` cycles with `409 dependency_cycle`, and `DELETE .../dependencies/:depId` removes the link (`WORKSPACE_WRITERS` enforced)
- [ ] `Task` exposes `blockedByCount` (open blocking tasks) and `TaskDetail` exposes `dependencies`; MSW mirrors cycle detection and link CRUD
- [ ] `TaskDetail` renders a Dependencies section (add/remove links) and Kanban cards show a "Blocked" indicator when `blockedByCount > 0` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
