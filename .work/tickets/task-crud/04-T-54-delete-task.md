# T-54: Delete a task from task detail and drawer, with its stored files

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.4
**Blocked by:** T-51, T-52
**Status:** done
**Tracker:** https://github.com/nhhthong/oxygen/issues/134
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/files/s3.storage.ts, apps/api/src/files/files.controller.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts, docs/DECISIONS.md
**Proof:** `pnpm --filter @oxygen-pm/api test` covers the permission matrix and cleanup; `pnpm e2e` deletes from the page and from the drawer
**Step:** close
**Base:** 5288e0b
**Baseline:** green

**What to build:** A person deletes a task after confirming. The task, its comments, activity, attachment rows and stored files are removed for good.

- [x] `DELETE :key` returns 204 for Owner or Admin on any task and for a Member on a task they created; 403 for another Member and for a Guest; 404 for a non-member
- [x] One shared rule decides who may delete, used by API, mock and UI; the button is hidden when it says no
- [x] A confirm dialog precedes the delete; Cancel keeps the task
- [x] No comment, activity or attachment row remains, and stored files are removed after the database commit; a storage failure is logged and the delete still succeeds
- [x] A deleted task number is not reused, in the API and in the mock
- [x] After deleting, the list and board no longer show the task and no 404 is logged

## Test plan (added by /dev:implement-ticket)
Tier: full
Seams: `canDeleteTask` (`packages/shared/src/task.ts`), `DELETE /api/workspaces/:slug/tasks/:key` (`TasksController` + `TasksService`), MSW mock handlers (`apps/web/src/mocks/handlers/tasks.ts`), and `TaskDetail` + `TaskDrawer` UI (`apps/web/src/components/tasks/TaskDetail.tsx`)
Baseline: `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web test && DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` -> all green (65 web + 16 api + 72 e2e)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Permission matrix (`204`/`403`/`404`) + cascade DB delete + post-commit storage delete & failure tolerance + non-reused key sequence | Integration (API) | `apps/api/test/tasks.spec.ts` | D-11 + T-54 criteria 1, 2, 4, 5 |
| Shared rule + mock delete cascade + non-reused key sequence in MSW | Unit + Handler (Mock) | `apps/web/src/mocks/handlers/tasks.test.ts` | D-11 + T-54 criteria 1, 2, 5 |
| UI delete button visibility by role, confirm/cancel dialog, delete from page and drawer, list/board removal with zero 404 console errors | E2E (Playwright) | `apps/web/e2e/task-detail.spec.ts` | T-54 criteria 2, 3, 6 |

Not applicable:
- Performance/load test: single-row cascade delete, no SLA target in spec.

## Result
- Goal: permanently delete a task with role-based permissions (`D-11`), database cascade cleanup, post-commit storage removal, monotonic key sequences, and confirmation UI with zero 404 console errors.
- Changed: added shared `canDeleteTask` (`packages/shared/src/task.ts`), `DELETE :key` API endpoint + `FOR UPDATE OF t` row locking (`tasks.controller.ts`, `tasks.service.ts`, `files.controller.ts`, `s3.storage.ts`), MSW `deleteTask` + monotonic `nextTaskSeq` + pre-awaited bodies (`mocks/handlers/tasks.ts`, `db.ts`), `useDeleteTask` + `AlertDialog` UI (`api/tasks.ts`, `TaskDetail.tsx`, `en.json`, `vi.json`), and `docs/DECISIONS.md`.
- Proof: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test` (14 files / 66 passed), `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` (12 files / 17 passed), `playwright test e2e/task-detail.spec.ts` (8/8 passed). Verdict: VERIFIED.
- D-11, confirmed by the owner on 2026-12-07: Owner and Admin any task, a Member their own, a Guest none; permanent, no restore, no bulk delete. No delete tool for MCP or the assistant; no realtime delete event.
- Applied: `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Inputs, Adversary Failure & Data), `review-pr`. Fixed all proven Impact/Adversary findings (row-locking `FOR UPDATE OF t`, `S3Storage.delete` error propagation, MSW `await request.json()` ordering, `tasks.spec.ts` & `DECISIONS.md` cleanups).
