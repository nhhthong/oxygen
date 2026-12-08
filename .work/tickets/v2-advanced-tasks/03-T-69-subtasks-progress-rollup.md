# T-69: One-level subtasks with progress rollup (D-14)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.1
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/172
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving 1-level subtasks (`D-14`) can be created, listed, and completed with progress rollup while rejecting depth > 1 (`400 invalid_parent`).
**Step:**
**Base:**
**Baseline:**

**What to build:** Add strictly 1-level-deep subtasks (`D-14`) via `Task.parentId` self-relation (`onDelete: SetNull` or `Cascade` — cascade/set-null cleanly with storage cleanup; `SetNull` keeps child tasks safe or `Cascade` removes subtasks), expose `parentId`, `subtaskCount`, and `subtaskDoneCount` on `Task` and `subtasks` on `TaskDetail`, reject creating a subtask under a subtask or cross-project parent (`400 invalid_parent`), and render a Subtasks section in `TaskDetail` + progress badge on Kanban cards (`en`/`vi`).

- [ ] Prisma schema adds nullable `Task.parentId` self-relation (`@@index([parentId])`, `onDelete: SetNull` so deleting a parent never orphans child attachment files) and applies cleanly via `prisma db push`
- [ ] `CreateTaskRequest` accepts optional `parentId`; API validates parent exists in the same project and has `parentId === null` (`400 invalid_parent` if depth > 1 or cross-project, locked under `Task FOR UPDATE` so concurrent nesting cannot exceed 1 level)
- [ ] `Task` includes optional `parentId`, `subtaskCount`, and `subtaskDoneCount`; `TaskDetail` includes `subtasks: Task[]`; MSW mirrors all rules identically
- [ ] `TaskDetail` renders a Subtasks list with inline "Add subtask" form and status toggle, and Kanban cards show a subtask progress badge (`done/total`) when `subtaskCount > 0` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
