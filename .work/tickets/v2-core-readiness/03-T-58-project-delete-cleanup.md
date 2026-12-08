# T-58: Project delete with attachment storage cleanup and confirmation UI

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.1
**Blocked by:** T-57
**Tracker:** https://github.com/nhhthong/oxygen/issues/145
**Status:** done
**New infrastructure:** none
**Files:** apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/DeleteProjectDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can permanently delete a project, all child attachment files are removed from storage (with errors logged cleanly), and the UI redirects to `/[ws]/projects`.
**Step:** close
**Base:** 58e4cd1
**Baseline:** green (API 12/12 files, 19/19 tests; Web 14/14 files, 70/70 tests)

**What to build:** Allow Workspace Owners and Admins to permanently delete a project via `DELETE /api/workspaces/:slug/projects/:key` (cascading tasks, statuses, comments, activity, and attachments while removing stored attachment files via `StorageService.delete` and propagating storage errors), with a confirmation dialog in the project header that redirects to the projects list.

- [x] `DELETE /api/workspaces/:slug/projects/:key` returns `204` for Owners/Admins, `403 forbidden` for Members/Guests, and `404 project_not_found` for missing projects (including concurrent double-delete returning `204` + `404`)
- [x] Project deletion locks the project row (`FOR UPDATE`), collects all task attachment object keys, removes the project and its child records atomically, and deletes stored files via `StorageService.delete` while logging/propagating storage failures
- [x] MSW handler deletes the project and all its tasks/comments/activity/attachments cleanly
- [x] Confirmation dialog in the project header requires explicit confirmation, deletes the project, invalidates project/task/dashboard queries, and navigates to `/[ws]/projects` (`en`/`vi` i18n)

## Test plan (added by /dev:implement-ticket)

Tier: full (severe: permanent deletion, auth boundary, concurrent row locking, external storage cleanup)
Seams:
- HTTP API `DELETE /api/workspaces/:slug/projects/:key` (NestJS + Prisma/PostgreSQL + StorageService)
- MSW handler `DELETE /api/workspaces/:slug/projects/:key` (Vitest)
- Browser UI `/[ws]/projects/[key]` header + `DeleteProjectDialog` (Playwright E2E + i18n key parity)
Baseline: `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` (green at `58e4cd1`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Owner/Admin delete -> `204`, cascades project/members/statuses/tasks/comments/activity/attachments, removes stored files | integration | `apps/api/test/projects.spec.ts` (`T-58`) | R14.1, ticket AC 1 & 2 |
| Member/Guest -> `403 forbidden`; outsider -> `404`; missing/null-byte -> `404 project_not_found`; concurrent double-delete -> `[204, 404]` | integration / concurrency | `apps/api/test/projects.spec.ts` (`T-58`) | R14.1, ticket AC 1 |
| Storage cleanup error logged via `Logger.warn`, request still returns `204` post-commit | integration | `apps/api/test/projects.spec.ts` (`T-58`) | ticket AC 2, `TasksService.deleteTask` pattern |
| MSW `DELETE` enforces `MEMBER_MANAGERS`, removes project + members + tasks + comments + activity + attachments, `404` on missing/null-byte | unit/handler | `apps/web/src/mocks/handlers/projects.test.ts` (`T-58`) | ticket AC 3 |
| Confirmation dialog deletes project, redirects to `/[ws]/projects` with 0 console errors; hidden for Members; `en`/`vi` parity | e2e + i18n | `apps/web/e2e/project.spec.ts`, `apps/web/src/i18n/messages.test.ts` | ticket AC 4 |

Not applicable:
- Performance/load test: no latency or throughput target in R14.1.

## Result

- **Goal:** Allow Workspace Owners and Admins to permanently delete a project with atomic DB cascade, post-commit attachment storage cleanup, MSW parity, and a confirmation dialog in `ProjectHeader` that redirects cleanly to `/[ws]/projects`.
- **Changes:**
  - Added `DELETE /api/workspaces/:slug/projects/:key` (`@HttpCode(204)`, `@RequireWorkspaceRoles(...MEMBER_MANAGERS)`) in `apps/api/src/projects/projects.controller.ts`.
  - Implemented `ProjectsService.deleteProject` in `apps/api/src/projects/projects.service.ts`: rejects null bytes, locks `Project` (`FOR UPDATE`) and child `Task` rows (`ORDER BY id FOR UPDATE`) inside a single transaction, collects all `TaskAttachment.objectKey` rows, deletes tasks then the project atomically (avoiding `Task.statusId -> TaskStatus` FK conflict on cascade), and deletes stored files post-commit via `StorageService.delete` with `Logger.warn` on errors.
  - Added `deleteProject` and `http.delete('*/api/workspaces/:slug/projects/:key')` in `apps/web/src/mocks/handlers/projects.ts` enforcing `MEMBER_MANAGERS` and purging project, `projectMembers`, tasks, comments, activity, and attachments.
  - Added `useDeleteProject` in `apps/web/src/api/projects.ts` (cancels and marks stale `['workspaces', slug, 'projects', key]` with `refetchType: 'none'` before invalidating other workspace queries so navigation produces 0 404 console errors), `DeleteProjectDialog.tsx` using `@astryxdesign/core/AlertDialog`, `ProjectHeader.tsx` wiring, and `en.json`/`vi.json` translations.
  - Added integration, MSW, and Playwright E2E tests in `apps/api/test/projects.spec.ts`, `apps/web/src/mocks/handlers/projects.test.ts`, and `apps/web/e2e/project.spec.ts`.
- **Proof:**
  - `pnpm lint`: exit 0 (0 errors, 2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck`: exit 0 across `packages/shared`, `apps/api`, `apps/web`.
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test`: `12 passed (12)`, `20 passed (20)` (including `T-58` in `test/projects.spec.ts`).
  - `pnpm --filter @oxygen-pm/web test`: `14 passed (14)`, `71 passed (71)` (including `T-58` in `src/mocks/handlers/projects.test.ts` and `src/i18n/messages.test.ts`).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e -- project.spec.ts`: `79 passed (3.3m)` (including `e2e/project.spec.ts` #35–#40 with 0 console errors).
- **Review (`review-code`, 4 axes):**
  - **Standards:** 0 findings.
  - **Spec:** 0 critical/warning, 1 nit.
  - **Impact:** Level 4 proof passed (5/5 real + able-to-fail checks against Postgres + SeaweedFS S3); Door: one-way.
  - **Adversary (Timing & Failure):** Found PostgreSQL `40P01` deadlock (16/30 rounds) on concurrent `DELETE project` vs `DELETE workspace member` — fixed by acquiring `Workspace FOR SHARE` at the start of `deleteProject` transaction to align with global `Workspace -> Project -> Task` lock hierarchy; re-verified 30/30 rounds + Impact proof + API (20/20) + Web (71/71) + lint + typecheck green.
- **Verdict:** `VERIFIED`
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Failure).
