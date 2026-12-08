# T-69: One-level subtasks with progress rollup (D-14)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.1
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/172
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving 1-level subtasks (`D-14`) can be created, listed, and completed with progress rollup while rejecting depth > 1 (`400 invalid_parent`).
**Step:** close
**Base:** 644d9db
**Baseline:** green

**What to build:** Add strictly 1-level-deep subtasks (`D-14`) via `Task.parentId` self-relation (`onDelete: SetNull` or `Cascade` — cascade/set-null cleanly with storage cleanup; `SetNull` keeps child tasks safe or `Cascade` removes subtasks), expose `parentId`, `subtaskCount`, and `subtaskDoneCount` on `Task` and `subtasks` on `TaskDetail`, reject creating a subtask under a subtask or cross-project parent (`400 invalid_parent`), and render a Subtasks section in `TaskDetail` + progress badge on Kanban cards (`en`/`vi`).

- [x] Prisma schema adds nullable `Task.parentId` self-relation (`@@index([parentId])`, `onDelete: SetNull` so deleting a parent never orphans child attachment files) and applies cleanly via `prisma db push`
- [x] `CreateTaskRequest` accepts optional `parentId`; API validates parent exists in the same project and has `parentId === null` (`400 invalid_parent` if depth > 1 or cross-project, locked under `Task FOR UPDATE` so concurrent nesting cannot exceed 1 level)
- [x] `Task` includes optional `parentId`, `subtaskCount`, and `subtaskDoneCount`; `TaskDetail` includes `subtasks: Task[]`; MSW mirrors all rules identically
- [x] `TaskDetail` renders a Subtasks list with inline "Add subtask" form and status toggle, and Kanban cards show a subtask progress badge (`done/total`) when `subtaskCount > 0` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

- **Tier:** `full`
- **Prisma:** `prisma db push && prisma generate` with `Task.parentId` self-relation (`onDelete: SetNull`, `@@index([parentId])`).
- **API (`apps/api/test/tasks.spec.ts`):** Create 1-level subtask, verify `parentId`, `subtaskCount`/`subtaskDoneCount` rollup on list and detail, `TaskDetail.subtasks` ordering (`createdAt asc, id asc`), status toggle updates `subtaskDoneCount`, reject depth > 1 / cross-project / unknown parent with `400 invalid_parent`, deleting parent sets child `parentId` to `null` (`SetNull`), deleting subtask decrements parent rollup.
- **MSW (`apps/web/src/mocks/handlers/tasks.test.ts`):** Mirror parent validation (`400 invalid_parent`), rollup counts on list & detail, `TaskDetail.subtasks`, and `SetNull` on parent delete.
- **UI & i18n (`apps/web/e2e/task-detail.spec.ts`, `src/i18n/messages.test.ts`):** Add subtask inline on top-level task, toggle subtask completion and observe rollup update, navigate to subtask and verify "Add subtask" is hidden + parent indicator shown, verify Kanban card displays `done/total` badge when `subtaskCount > 0`, verify `en`/`vi` key parity.

## Result

- **Goal:** Add strictly 1-level subtasks (`D-14`) with progress rollup across Prisma, shared Zod contract, NestJS API, MSW, and Web UI (`TaskDetail` + `KanbanBoard`, `en`/`vi`).
- **Changes:**
  - `apps/api/prisma/schema.prisma`: added nullable `parentId` self-relation (`TaskSubtasks`, `onDelete: SetNull`) and `@@index([parentId])` on `Task`.
  - `packages/shared/src/task.ts`: added optional `parentId`, `subtaskCount`, `subtaskDoneCount` on `Task`, `parentId` on `CreateTaskRequest`, and `subtasks` on `TaskDetail`.
  - `apps/api/src/tasks/tasks.service.ts`: validated `parentId` under `Task FOR UPDATE` (following global lock order `Workspace FOR SHARE` -> `Project` -> `Task FOR UPDATE`), rejecting missing/cross-project/depth>1 with `400 invalid_parent`; added single-query `getSubtaskRollups` for `listTasks`, `updateTask`, and `bulkUpdate`; included ordered `subtasks` on `getTaskDetail`; emitted `task:updated` for parent on subtask create, status change, and delete.
  - `apps/web/src/mocks/handlers/tasks.ts`: mirrored `parentId` validation (`400 invalid_parent`), `withSubtaskRollup` counts, `TaskDetail.subtasks`, and `onDelete: SetNull` on parent delete.
  - `apps/web/src/components/tasks/TaskDetail.tsx`, `apps/web/src/components/projects/KanbanBoard.tsx`, `apps/web/messages/{en,vi}.json`: added Subtasks section (progress badge, clickable rows, completion checkbox toggle, inline Add subtask form on top-level tasks; subtle `Subtask` badge and hidden Add subtask form on subtasks), compact Kanban progress badge when `subtaskCount > 0`, and full `en`/`vi` i18n parity.
  - `apps/api/test/tasks.spec.ts`, `apps/web/src/mocks/handlers/tasks.test.ts`, `apps/web/e2e/task-detail.spec.ts`: added integration, MSW, and Playwright E2E tests.
- **Proof & verdict:** `VERIFIED`
  - `DATABASE_URL=... pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate` -> exit 0
  - `DATABASE_URL=... S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/tasks.spec.ts` -> 6 passed
  - `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/tasks.test.ts src/i18n/messages.test.ts` -> 12 passed
  - `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` -> 12 passed
  - `pnpm lint` -> exit 0 (0 errors)
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exit 0
- **Applied:** `implement-ticket` (steps 0–4); `skip: review/deliver/close: coordinator handles review, commit, PR, and merge`.
