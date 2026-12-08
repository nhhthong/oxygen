# T-71: Managed workspace labels and saved filter views

**Type:** feature
**Parent:** v2-advanced-tasks
**Requirements:** R15.5
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/174
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/workspace.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/workspaces.spec.ts, apps/web/src/api/workspaces.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/components/settings/LabelsSettings.tsx, apps/web/src/components/settings/sections.ts, apps/web/src/app/[ws]/settings/labels/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- workspaces.spec.ts`, `pnpm --filter @oxygen-pm/web test -- workspaces.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/tasks.spec.ts` pass, proving workspace labels (name + color) and saved task filter/sort/group views can be created, applied, and deleted across API, MSW, and UI.
**Step:** close
**Base:** 5cf0a0a
**Baseline:** green

**What to build:** Add workspace-level managed labels (`WorkspaceLabel` with name & color, `GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/labels` for `WORKSPACE_WRITERS` / `MEMBER_MANAGERS`) and reusable saved task filter/sort/group views (`SavedView` with name + serialized filter state, `GET`/`POST`/`DELETE /api/workspaces/:slug/views`), mirrored in MSW and wired into `/[ws]/tasks` (saved views bar + "Save view" button) and Settings (`en`/`vi`).

- [x] Prisma schema adds `WorkspaceLabel` (`@@unique([workspaceId, name])`) and `SavedView` (`@@index([workspaceId, userId])`) with `onDelete: Cascade` to `Workspace`, applied cleanly via `prisma db push`
- [x] Shared Zod contracts define `WorkspaceLabel`, `CreateLabelRequest`, `UpdateLabelRequest`, `SavedView`, `CreateSavedViewRequest`
- [x] API exposes `GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/labels` (Owner/Admin manage, all members read; duplicate name -> `409 label_taken`) and `GET`/`POST`/`DELETE /api/workspaces/:slug/views` (members save/list/delete their own views or workspace views), mirrored in MSW
- [x] `/[ws]/tasks` lets users save the current filter/sort/group query as a named view, apply any saved view with one click, and delete saved views (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

Tier: `full`
- Schema & client: `DATABASE_URL=... pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate`
- API integration: `DATABASE_URL=... S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/workspaces.spec.ts` (label RBAC, `409 label_taken`, NUL/cross-workspace `404 label_not_found`; saved view writer/creator/manager RBAC, creation ordering, NUL/missing `404 view_not_found`)
- MSW & i18n unit: `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/workspaces.test.ts src/i18n/messages.test.ts`
- E2E UI: `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/tasks.spec.ts` (save/apply/delete saved views on `/[ws]/tasks`; add/edit/delete managed labels on `/[ws]/settings/labels`)
- Static checks: `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck && pnpm lint`

## Result

- Goal: Add workspace-level managed labels and reusable saved task filter/sort/group views across Prisma, shared Zod contracts, NestJS API, MSW mocks, and Next.js/Astryx UI (`en`/`vi`).
- What changed:
  - Added `WorkspaceLabel` and `SavedView` models to `apps/api/prisma/schema.prisma` (cascading deletes, unique `[workspaceId, name]`, indexes) and pushed/generated Prisma client.
  - Added `LabelColor`, `WorkspaceLabel`, `LabelList`, `CreateLabelRequest`, `UpdateLabelRequest`, `SavedViewFilters`, `SavedView`, `SavedViewList`, and `CreateSavedViewRequest` to `packages/shared/src/workspace.ts`.
  - Added `GET`/`POST`/`PATCH`/`DELETE /api/workspaces/:slug/labels` and `GET`/`POST`/`DELETE /api/workspaces/:slug/views` to `WorkspacesController` & `WorkspacesService`, mirrored in MSW (`apps/web/src/mocks/db.ts`, `apps/web/src/mocks/handlers/workspaces.ts`) with full unit/integration tests.
  - Added TanStack Query hooks in `apps/web/src/api/workspaces.ts`, `LabelsSettings` + `/[ws]/settings/labels` route, Saved Views bar + Save View dialog on `/[ws]/tasks`, `en`/`vi` i18n parity, and Playwright E2E coverage.
- Proof:
  - `prisma db push && prisma generate`: passed (DB in sync, client generated)
  - `vitest run test/workspaces.spec.ts`: 6/6 passed
  - `vitest run src/mocks/handlers/workspaces.test.ts src/i18n/messages.test.ts`: 11/11 passed (2 files)
  - `playwright test e2e/tasks.spec.ts`: 7/7 passed
  - `next typegen && pnpm typecheck && pnpm lint`: 0 errors
- Verdict: `VERIFIED`
- Applied: `implement-ticket` (steps 0–4), `skip: review: handled by coordinator`, `skip: deliver: handled by coordinator`
