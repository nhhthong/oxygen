# T-71: Managed workspace labels and saved filter views

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.5
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/174
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/workspace.ts, packages/shared/src/index.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/workspaces.spec.ts, apps/web/src/api/workspaces.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/components/settings/LabelsSettings.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- workspaces.spec.ts`, `pnpm --filter @oxygen-pm/web test -- workspaces.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/tasks.spec.ts` pass, proving workspace labels (name + color) and saved task filter/sort/group views can be created, applied, and deleted across API, MSW, and UI.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add workspace-level managed labels (`WorkspaceLabel` with name & color, `GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/labels` for `WORKSPACE_WRITERS` / `MEMBER_MANAGERS`) and reusable saved task filter/sort/group views (`SavedView` with name + serialized filter state, `GET`/`POST`/`DELETE /api/workspaces/:slug/views`), mirrored in MSW and wired into `/[ws]/tasks` (saved views bar + "Save view" button) and Settings (`en`/`vi`).

- [ ] Prisma schema adds `WorkspaceLabel` (`@@unique([workspaceId, name])`) and `SavedView` (`@@index([workspaceId, userId])`) with `onDelete: Cascade` to `Workspace`, applied cleanly via `prisma db push`
- [ ] Shared Zod contracts define `WorkspaceLabel`, `CreateLabelRequest`, `UpdateLabelRequest`, `SavedView`, `CreateSavedViewRequest`
- [ ] API exposes `GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/labels` (Owner/Admin manage, all members read; duplicate name -> `409 label_taken`) and `GET`/`POST`/`DELETE /api/workspaces/:slug/views` (members save/list/delete their own views or workspace views), mirrored in MSW
- [ ] `/[ws]/tasks` lets users save the current filter/sort/group query as a named view, apply any saved view with one click, and delete saved views (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
