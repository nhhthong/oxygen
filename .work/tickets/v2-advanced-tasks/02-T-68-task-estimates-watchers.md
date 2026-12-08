# T-68: Task effort estimates and watchers (auto-watch + toggle)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.3
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/171
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving tasks store optional integer estimates, auto-watch creators/assignees/commenters, and let members watch/unwatch tasks.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add an optional non-negative integer `estimate` field on `Task` and a `TaskWatcher` table (with auto-watch on task create, assignee change, and comment, plus `POST`/`DELETE /api/workspaces/:slug/tasks/:key/watch` manual toggle and `watcherIds` on `TaskDetail`), mirrored in MSW and exposed in `TaskDetail` properties panel (`en`/`vi`).

- [ ] Prisma schema adds nullable `Task.estimate Int?` and `TaskWatcher` (`@@unique([taskId, userId])`, `@@index([userId])`, `onDelete: Cascade`), applied cleanly via `prisma db push`
- [ ] Shared `Task` / `CreateTaskRequest` / `UpdateTaskRequest` include optional nullable `estimate` (integer `0..1000`), and `TaskDetail` includes `watcherIds: string[]`
- [ ] API auto-adds creator on `createTask`, new assignee on `createTask`/`updateTask`/`bulkUpdate`, and author on `addComment` to `TaskWatcher` (idempotent), and exposes `POST`/`DELETE .../tasks/:key/watch` for workspace members
- [ ] MSW and `TaskDetail` UI support editing `estimate` and toggling watch/unwatch with watcher count (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
