# T-59: Custom per-project workflow statuses: create, rename, recategorize, and reorder

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.2
**Blocked by:** T-57
**Tracker:** https://github.com/nhhthong/oxygen/issues/146
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/ProjectStatusesDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can create, rename, recategorize, and reorder project statuses and Kanban columns update to match.
**Step:** close
**Base:** 2b210d5
**Baseline:** green (API 12/12 files 20/20 tests, web 14/14 files 71/71 tests)

**What to build:** Allow Workspace Owners and Admins to customize a project's workflow statuses — creating new statuses (with unique generated slugs), renaming or changing the category of existing statuses, and reordering statuses — exposed through REST endpoints, MSW handlers, and a "Manage statuses" dialog in the project header that updates Kanban columns and task status pickers immediately.

- [x] Shared Zod contracts define status create, update (`name`, `category`), and reorder (`statusIds`) payloads
- [x] API endpoints (`POST .../statuses`, `PATCH .../statuses/:statusId`, `PUT .../statuses/reorder`) enforce Owner/Admin permissions (`403` for Member/Guest), lock the project row during mutations, and maintain contiguous `position` ordering
- [x] MSW handlers mirror status create, update, and reorder in memory
- [x] "Manage statuses" dialog in the project header lets Owners/Admins add, rename, change category, and reorder statuses (`en`/`vi` i18n), with Kanban columns and task status pickers immediately reflecting the updated order and names

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams:
- REST API (`POST/PATCH/PUT /api/workspaces/:slug/projects/:key/statuses...`) against real NestJS + PostgreSQL (`apps/api/test/projects.spec.ts`)
- MSW project handlers (`apps/web/src/mocks/handlers/projects.test.ts`) + i18n key parity (`apps/web/src/i18n/messages.test.ts`)
- Project page UI ("Manage statuses" dialog, Kanban columns, task status picker) via Playwright (`apps/web/e2e/project.spec.ts`)
Baseline: `DATABASE_URL=... S3_ENDPOINT=... pnpm --filter @oxygen-pm/api test && pnpm --filter @oxygen-pm/web test` (green at `2b210d5`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Shared Zod contracts validate create, update, reorder, list payloads | contract | `projects.spec.ts` + `projects.test.ts` parse all responses | T-59 criteria & R14.2 |
| Owner/Admin create, rename, recategorize, reorder statuses; slug dedup & fallback; contiguous positions; concurrent creates serialized | integration + concurrency | `apps/api/test/projects.spec.ts` (`T-59`) | T-59 criteria, D-4, CLAUDE.md |
| Role/boundary enforcement (`403` Member/Guest, `404` outsider/missing/null-byte, `400` bad permutation) | integration | `apps/api/test/projects.spec.ts` + `apps/web/src/mocks/handlers/projects.test.ts` | T-59 criteria & D-7 |
| MSW mirrors create, update (including embedded `task.status`), and reorder | unit/MSW | `apps/web/src/mocks/handlers/projects.test.ts` | T-59 criteria |
| UI dialog adds, renames, recategorizes, reorders statuses; Kanban columns and task status picker update; Member does not see button | e2e | `apps/web/e2e/project.spec.ts` | T-59 criteria |
| `en.json` and `vi.json` key parity | unit | `apps/web/src/i18n/messages.test.ts` | CLAUDE.md §7 |

Not applicable:
- benchmark/load: no latency target in R14.2

## Result

- **Goal:** Let Workspace Owners and Admins create, rename, recategorize, and reorder per-project workflow statuses across shared contracts, NestJS/PostgreSQL API, MSW mocks, and a "Manage statuses" header dialog.
- **Changed:**
  - `packages/shared/src/task.ts`: added `CreateProjectStatusRequest`, `UpdateProjectStatusRequest`, `ReorderProjectStatusesRequest`, `ProjectStatusListResponse`, and `slugifyStatusName`.
  - `apps/api/src/projects/projects.controller.ts` & `projects.service.ts`: added `POST .../statuses`, `PATCH .../statuses/:statusId`, and `PUT .../statuses/reorder` guarded by `@RequireWorkspaceRoles(...MEMBER_MANAGERS)`, locking `Project FOR UPDATE` inside transactions, validating exact permutations on reorder, and keeping contiguous `position` (`0..N-1`).
  - `apps/web/src/mocks/handlers/projects.ts` & `apps/web/src/api/projects.ts`: added matching MSW handlers (reading `await request.json()` before `workspaceAccess`, rejecting `\0`, and syncing embedded `task.status` on update) and React Query mutation hooks invalidating `['workspaces', slug]`.
  - `apps/web/src/components/projects/ProjectStatusesDialog.tsx`, `ProjectHeader.tsx`, `apps/web/src/app/[ws]/projects/[key]/page.tsx`, `apps/web/messages/en.json`, `apps/web/messages/vi.json`: added Astryx-based "Manage statuses" dialog for Owners/Admins with full `en`/`vi` i18n.
  - Tests: `apps/api/test/projects.spec.ts`, `apps/web/src/mocks/handlers/projects.test.ts`, `apps/web/e2e/project.spec.ts`.
- **Proof:**
  - `pnpm lint`: exited 0 (0 errors, 2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm typecheck`: exited 0 across `packages/shared`, `apps/api`, `apps/web`.
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test`: 12 passed (12 files), 21 passed (21 tests), including `test/projects.spec.ts` (4/4).
  - `pnpm --filter @oxygen-pm/web test`: 14 passed (14 files), 72 passed (72 tests), including `src/mocks/handlers/projects.test.ts` (9/9) and `src/i18n/messages.test.ts` (1/1).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts`: 7 passed (41.8s).
- **Review (`review-code`, 4 axes):**
  - **Standards:** Fixed stale error banner reset across mutations and reused `UpdateProjectStatusRequest` prop type in `ProjectStatusesDialog.tsx`; 2 nits noted.
  - **Spec:** 0 findings.
  - **Impact:** Level 4 proof passed (real + able-to-fail on `Project FOR UPDATE` slug dedup & contiguous positions); Door: two-way.
  - **Adversary (Timing & Inputs):** 0 breakage across 8 probes (12 concurrent identical creates, reorder vs create, reorder vs reorder, create vs delete project, emoji/non-ASCII/prototype keys, `statusId = "reorder"`, MSW parity).
- **Verdict:** VERIFIED
- **Pre-existing failures:** none
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Inputs).
