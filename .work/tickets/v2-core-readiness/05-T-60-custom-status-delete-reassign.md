# T-60: Delete custom workflow status with atomic task reassignment

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.2
**Blocked by:** T-59
**Tracker:** https://github.com/nhhthong/oxygen/issues/147
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectStatusesDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving deleting the last status returns `409 last_status`, deleting a status with tasks requires and applies `replacementStatusId` atomically, and Kanban/task lists reflect reassigned tasks.
**Step:** close
**Base:** 575c710
**Baseline:** green (API 12/12 files, 21/21 tests; Web 14/14 files, 72/72 tests)

**What to build:** Allow Workspace Owners and Admins to delete a custom workflow status on a project via `DELETE /api/workspaces/:slug/projects/:key/statuses/:statusId`, rejecting deletion of the final remaining status (`409 last_status`) and requiring a same-project `replacementStatusId` whenever tasks currently use that status (reassigning them atomically under row lock before deleting the status), with matching MSW and dialog UI support.

- [x] Deleting the only remaining status on a project returns `409 last_status`
- [x] Deleting a status that still has tasks without a valid same-project `replacementStatusId` returns `409 status_in_use`; supplying a valid `replacementStatusId` locks affected task rows (`FOR UPDATE`), moves them to the replacement status, and deletes the status atomically
- [x] MSW handler enforces `409 last_status` and `replacementStatusId` reassignment identically
- [x] "Manage statuses" dialog lets Owners/Admins delete an unused status directly or choose a replacement status when tasks exist (`en`/`vi` i18n), updating Kanban and task lists cleanly

## Test plan (added by /dev:implement-ticket)

- **Tier:** `light` (extends existing shared Zod, NestJS/Postgres API, MSW/Vitest, and Playwright E2E seams).
- **Seam 1 (Shared + NestJS/Postgres API — `apps/api/test/projects.spec.ts`):**
  - Member/Guest -> `403 forbidden`; Outsider / missing project / missing status / null-byte params -> `404`.
  - Delete unused status -> `200 ProjectStatusListResponse` with remaining statuses re-packed to `0..N-1`.
  - Delete status with tasks and no `replacementStatusId` -> `409 status_in_use`.
  - Delete with invalid/self/cross-project `replacementStatusId` -> `400 invalid_status`.
  - Delete status with tasks and valid same-project `replacementStatusId` -> `200`, all affected tasks atomically moved to replacement status, deleted status removed, positions `0..N-1`.
  - Delete final remaining status -> `409 last_status`.
- **Seam 2 (MSW + Vitest — `apps/web/src/mocks/handlers/projects.test.ts`):**
  - Mirror all role, `404`, `400 invalid_status`, `409 status_in_use`, `409 last_status`, unused delete, and task-reassign delete checks.
- **Seam 3 (Playwright E2E — `apps/web/e2e/project.spec.ts`):**
  - Owner opens Manage statuses dialog, deletes an unused status directly, deletes a status that has tasks by picking a replacement status in the inline reassignment UI, and verifies Kanban columns and reassigned tasks update cleanly with zero console errors.

## Result

- **Goal:** Allow Workspace Owners and Admins to delete custom project workflow statuses with atomic task reassignment under row locks and `409 last_status` / `409 status_in_use` guards.
- **Changes:**
  - Added `DeleteProjectStatusQuery` (`?replacementStatusId=<slug>`) to `packages/shared/src/task.ts`.
  - Added `DELETE /api/workspaces/:slug/projects/:key/statuses/:statusId` in `apps/api/src/projects/projects.controller.ts` and `ProjectsService.deleteStatus` in `apps/api/src/projects/projects.service.ts` locking `Project FOR UPDATE` then project `Task` rows `ORDER BY id FOR UPDATE`, validating `404 status_not_found`, `409 last_status`, `400 invalid_status`, and `409 status_in_use`, atomically reassigning tasks, deleting the status, re-packing positions `0..N-1`, and returning `200 ProjectStatusListResponse`.
  - Mirrored all rules in `apps/web/src/mocks/handlers/projects.ts` and added `useDeleteProjectStatus` in `apps/web/src/api/projects.ts`.
  - Added per-row delete button (disabled when `statuses.length <= 1`) and inline replacement-status selector on `409 status_in_use` to `apps/web/src/components/projects/ProjectStatusesDialog.tsx` with `en`/`vi` i18n keys.
  - Added integration, MSW, and Playwright E2E tests in `apps/api/test/projects.spec.ts`, `apps/web/src/mocks/handlers/projects.test.ts`, and `apps/web/e2e/project.spec.ts`.
- **Proof (VERIFIED):**
  - `pnpm lint` -> exited 0 (0 errors; 2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exited 0 across `packages/shared`, `apps/api`, `apps/web`.
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` -> `Test Files 12 passed (12)`, `Tests 22 passed (22)` (including `test/projects.spec.ts` 5/5).
  - `pnpm --filter @oxygen-pm/web test` -> `Test Files 14 passed (14)`, `Tests 73 passed (73)` (including `projects.test.ts` 10/10 and `messages.test.ts` 1/1).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts` -> `8 passed (48.1s)`.
- **Review (`review-code`, 4 axes):**
  - **Standards:** Fixed stale `reassigningId`/`replacementId` state when another status is deleted in `ProjectStatusesDialog.tsx`; 1 nit noted.
  - **Spec:** 0 findings.
  - **Impact:** Level 4 proof passed (20/20 race rounds + 15/15 reassign race rounds + able-to-fail on broken copy without `Task FOR UPDATE`); Door: two-way.
  - **Adversary (Timing & Inputs):** Found PostgreSQL `40P01` deadlock (10/12 rounds) on concurrent `DELETE status` vs `removeMember` and repeated/null-byte `replacementStatusId` MSW parity gap — fixed by adding `Workspace FOR SHARE` before `lockProject` in `deleteStatus` and validating `getAll('replacementStatusId')` in MSW; re-verified deadlock probe (0/12 deadlocks), MSW probe, Impact proof, API (22/22), Web (73/73), lint, and typecheck green.
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Inputs).
