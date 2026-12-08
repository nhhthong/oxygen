# T-68: Task effort estimates and watchers (auto-watch + toggle)

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.3
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/171
**Status:** in-progress
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving tasks store optional integer estimates, auto-watch creators/assignees/commenters, and let members watch/unwatch tasks.
**Step:** review
**Base:** 3c4464e
**Baseline:** green

**What to build:** Add an optional non-negative integer `estimate` field on `Task` and a `TaskWatcher` table (with auto-watch on task create, assignee change, and comment, plus `POST`/`DELETE /api/workspaces/:slug/tasks/:key/watch` manual toggle and `watcherIds` on `TaskDetail`), mirrored in MSW and exposed in `TaskDetail` properties panel (`en`/`vi`).

- [x] Prisma schema adds nullable `Task.estimate Int?` and `TaskWatcher` (`@@unique([taskId, userId])`, `@@index([userId])`, `onDelete: Cascade`), applied cleanly via `prisma db push`
- [x] Shared `Task` / `CreateTaskRequest` / `UpdateTaskRequest` include optional nullable `estimate` (integer `0..1000`), and `TaskDetail` includes `watcherIds: string[]`
- [x] API auto-adds creator on `createTask`, new assignee on `createTask`/`updateTask`/`bulkUpdate`, and author on `addComment` to `TaskWatcher` (idempotent), and exposes `POST`/`DELETE .../tasks/:key/watch` for workspace members
- [x] MSW and `TaskDetail` UI support editing `estimate` and toggling watch/unwatch with watcher count (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams:
- Shared Zod schemas (`packages/shared/src/task.ts`): `Task`, `CreateTaskRequest`, `UpdateTaskRequest`, `TaskDetail`, `TaskWatchersResponse`
- NestJS API + PostgreSQL (`POST/PATCH /api/workspaces/:slug/tasks`, `PATCH/GET /api/workspaces/:slug/tasks/:key`, `POST .../comments`, `POST/DELETE .../watch`, `DELETE /api/workspaces/:slug/members/:userId`)
- MSW mock handlers (`apps/web/src/mocks/handlers/tasks.ts`)
- Web UI (`apps/web/src/components/tasks/TaskDetail.tsx` via Playwright E2E)
Baseline: `DATABASE_URL=... S3_ENDPOINT=... pnpm --filter @oxygen-pm/api exec vitest run test/tasks.spec.ts test/workspaces.spec.ts && pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/tasks.test.ts src/i18n/messages.test.ts`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Prisma schema push & client generation | schema | `prisma db push && prisma generate` | T-68 AC 1 (`estimate Int?`, `TaskWatcher` unique/index/cascade) |
| Estimate validation (`0..1000` int, `null` clear, reject `<0`/`>1000`/float) | integration | `apps/api/test/tasks.spec.ts` | T-68 AC 2 (literal bounds `0..1000`, `null`) |
| Auto-watch on create (creator + assignee), updateTask, bulkUpdate, addComment (idempotent) | integration | `apps/api/test/tasks.spec.ts` | T-68 AC 3 |
| Watch/unwatch toggle for members including Guest, 404 for non-member/unknown key/NUL byte | integration | `apps/api/test/tasks.spec.ts` | T-68 AC 3 & workspace isolation rule |
| Member removal cleans up `TaskWatcher` rows in workspace | integration | `apps/api/test/tasks.spec.ts` | Workspace member removal consistency |
| MSW estimate persistence, auto-watch, and watch/unwatch access | unit/handler | `apps/web/src/mocks/handlers/tasks.test.ts` | T-68 AC 4 |
| i18n parity (`en.json` / `vi.json`) | unit | `apps/web/src/i18n/messages.test.ts` | Repo i18n rule |
| TaskDetail estimate editing, clearing, and watch/unwatch toggle with count | e2e | `apps/web/e2e/task-detail.spec.ts` | T-68 AC 4 |

Not applicable:
- benchmark: no latency/throughput SLA in T-68.

## Result

- **Goal:** Add optional integer effort estimates (`0..1000`) and task watchers (auto-watch on create/assign/comment + manual watch/unwatch toggle) across Prisma, shared schemas, NestJS API, MSW, and `TaskDetail` UI (`en`/`vi`).
- **Changed:**
  - `apps/api/prisma/schema.prisma`: added nullable `Task.estimate Int?`, `TaskWatcher` model (`@@unique([taskId, userId])`, `@@index([userId])`, `onDelete: Cascade`), and relations on `Task`/`User`.
  - `packages/shared/src/task.ts`: added `TaskEstimate` (`0..1000` int), `estimate` on `Task` / `CreateTaskRequest` / `UpdateTaskRequest`, `watcherIds` on `TaskDetail`, and `TaskWatchersResponse`.
  - `apps/api/src/tasks/tasks.controller.ts`, `apps/api/src/tasks/tasks.service.ts`, `apps/api/src/workspaces/workspaces.service.ts`: persisted `estimate`, serialized `estimate` and `watcherIds`, added idempotent auto-watch on `createTask`/`updateTask`/`bulkUpdate`/`addComment`, added `POST`/`DELETE .../tasks/:key/watch` (all workspace members including Guest; `Workspace FOR SHARE` -> `Task FOR UPDATE` lock order; NUL-byte `404`), and cleaned up `TaskWatcher` rows in `WorkspacesService.removeMember`.
  - `apps/web/src/mocks/db.ts`, `apps/web/src/mocks/handlers/tasks.ts`, `apps/web/src/api/tasks.ts`, `apps/web/src/components/tasks/TaskDetail.tsx`, `apps/web/messages/{en,vi}.json`: mirrored estimates and watchers in MSW, added `useWatchTask`/`useUnwatchTask` hooks, and added Estimate input (disabled for Guest) and Watch/Watching toggle with watcher count in `TaskDetail`.
  - Tests: `apps/api/test/tasks.spec.ts`, `apps/web/src/mocks/handlers/tasks.test.ts`, `apps/web/e2e/task-detail.spec.ts`.
- **Proof:**
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate` -> exit 0 (synced & generated)
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/tasks.spec.ts test/workspaces.spec.ts` -> 2 files, 9 passed
  - `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/tasks.test.ts src/i18n/messages.test.ts` -> 2 files, 11 passed
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` -> 11 passed
  - `pnpm lint` -> exit 0 (0 errors)
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exit 0
- **Verdict:** VERIFIED
- **Applied:** `implement-ticket` (steps 0–4), `test-plan`; `skip: review: handled by coordinator`, `skip: deliver: handled by coordinator`.
