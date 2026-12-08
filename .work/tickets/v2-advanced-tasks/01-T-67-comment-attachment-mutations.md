# T-67: Comment edit/delete and individual task attachment delete

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.4
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/170
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/tasks.spec.ts, apps/api/test/files.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts files.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving comment authors and Owners/Admins can edit/delete comments and delete individual attachments with storage cleanup.
**Step:** close
**Base:** af4b035
**Baseline:** green

**What to build:** Allow comment authors (and Workspace Owners/Admins) to edit or delete comments (`PATCH`/`DELETE /api/workspaces/:slug/tasks/:key/comments/:commentId`) and allow uploaders or Owners/Admins to delete individual task attachments (`DELETE /api/workspaces/:slug/tasks/:key/attachments/:attachmentId`, locking the task `FOR UPDATE`, removing the DB row, and deleting the stored object via `StorageService.delete`), mirrored in MSW and wired into `TaskDetail` (`en`/`vi`).

- [x] Shared `UpdateCommentRequest` schema and permission helpers (`canManageComment`, `canDeleteAttachment` — Owner/Admin or author/uploader; Guest never) live in `packages/shared/src/task.ts`
- [x] API `PATCH`/`DELETE .../comments/:commentId` and `DELETE .../attachments/:attachmentId` lock `Task FOR UPDATE`, enforce permissions (`403 forbidden`), handle missing/null-byte IDs (`404`), and delete stored attachment objects post-commit via `StorageService.delete` logging failures cleanly
- [x] MSW handlers mirror comment edit/delete and attachment delete with matching permission checks (`await request.json()` before lookup)
- [x] `TaskDetail` renders inline edit/delete controls on comments and delete button on attachments for authorized users (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

Tier: full (deletes and authorization boundaries)
Seams:
- Shared Zod schema & permission helpers (`packages/shared/src/task.ts`: `UpdateCommentRequest`, `canManageComment`, `canDeleteAttachment`)
- NestJS HTTP API + PostgreSQL + StorageService (`PATCH`/`DELETE /api/workspaces/:slug/tasks/:key/comments/:commentId`, `DELETE /api/workspaces/:slug/tasks/:key/attachments/:attachmentId`)
- MSW mock handlers (`apps/web/src/mocks/handlers/tasks.ts`) + i18n message parity (`en.json` / `vi.json`)
- Web UI (`apps/web/src/components/tasks/TaskDetail.tsx` via Playwright E2E)
Baseline: `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts files.spec.ts` and `pnpm --filter @oxygen-pm/web test -- tasks.test.ts messages.test.ts`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| `canManageComment`, `canDeleteAttachment`, `UpdateCommentRequest` | unit | `apps/web/src/mocks/handlers/tasks.test.ts` | T-67 criteria & D-11 role matrix (Owner/Admin any, Member own, Guest none) |
| API comment edit/delete permissions, 404/NUL bytes, DB update/delete, realtime event | integration | `apps/api/test/tasks.spec.ts` | T-67 criteria (`200`/`204`/`400`/`403`/`404`) |
| API attachment delete permissions, 404/NUL bytes, DB delete, post-commit `StorageService.delete` & failure logging | integration | `apps/api/test/files.spec.ts` | T-67 criteria (`204`/`403`/`404`, storage object removed, storage error logged without failing 204) |
| MSW comment edit/delete & attachment delete parity + non-member 404 / Guest 403 / other Member 403 | unit/integration | `apps/web/src/mocks/handlers/tasks.test.ts` | T-67 criteria & API contract |
| `en.json` / `vi.json` i18n key parity | unit | `apps/web/src/i18n/messages.test.ts` | Existing i18n parity contract |
| `TaskDetail` inline comment edit/delete & attachment delete UI + role visibility | e2e | `apps/web/e2e/task-detail.spec.ts` | T-67 criteria |

Not applicable:
- Performance/benchmark: no latency budget specified in R15.4 or T-67.

## Result

- Added `UpdateCommentRequest`, `canManageComment`, `canDeleteAttachment`, and nullable `TaskComment.updatedAt` in `packages/shared/src/task.ts`, plus `TaskComment.updatedAt` in `apps/api/prisma/schema.prisma`.
- Implemented `PATCH`/`DELETE /api/workspaces/:slug/tasks/:key/comments/:commentId` in `apps/api/src/tasks/tasks.controller.ts` and `tasks.service.ts` and `DELETE /api/workspaces/:slug/tasks/:key/attachments/:attachmentId` in `apps/api/src/files/files.controller.ts` with `Task FOR UPDATE` locking, permission checks, NUL-byte/404 handling, and post-commit `StorageService.delete` cleanup with error logging.
- Mirrored endpoints in `apps/web/src/mocks/handlers/tasks.ts` and added TanStack Query hooks (`useUpdateComment`, `useDeleteComment`, `useDeleteAttachment`) in `apps/web/src/api/tasks.ts`.
- Wired inline comment edit/remove and attachment remove controls into `apps/web/src/components/tasks/TaskDetail.tsx` with Astryx components, permission guards, author/timestamp comment-activity pairing, and full `en`/`vi` i18n parity (`apps/web/messages/en.json`, `apps/web/messages/vi.json`).
- Verification:
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/tasks.spec.ts test/files.spec.ts` — 2 files, 6 tests passed.
  - `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/tasks.test.ts src/i18n/messages.test.ts` — 2 files, 10 tests passed.
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` — 10 tests passed.
  - `pnpm lint` and `pnpm typecheck` — passed with 0 errors.

