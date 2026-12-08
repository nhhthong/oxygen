# T-67: Comment edit/delete and individual task attachment delete

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.4
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/170
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/tasks.spec.ts, apps/api/test/files.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts files.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/task-detail.spec.ts` pass, proving comment authors and Owners/Admins can edit/delete comments and delete individual attachments with storage cleanup.
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow comment authors (and Workspace Owners/Admins) to edit or delete comments (`PATCH`/`DELETE /api/workspaces/:slug/tasks/:key/comments/:commentId`) and allow uploaders or Owners/Admins to delete individual task attachments (`DELETE /api/workspaces/:slug/tasks/:key/attachments/:attachmentId`, locking the task `FOR UPDATE`, removing the DB row, and deleting the stored object via `StorageService.delete`), mirrored in MSW and wired into `TaskDetail` (`en`/`vi`).

- [ ] Shared `UpdateCommentRequest` schema and permission helpers (`canManageComment`, `canDeleteAttachment` — Owner/Admin or author/uploader; Guest never) live in `packages/shared/src/task.ts`
- [ ] API `PATCH`/`DELETE .../comments/:commentId` and `DELETE .../attachments/:attachmentId` lock `Task FOR UPDATE`, enforce permissions (`403 forbidden`), handle missing/null-byte IDs (`404`), and delete stored attachment objects post-commit via `StorageService.delete` logging failures cleanly
- [ ] MSW handlers mirror comment edit/delete and attachment delete with matching permission checks (`await request.json()` before lookup)
- [ ] `TaskDetail` renders inline edit/delete controls on comments and delete button on attachments for authorized users (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
