# T-38: Workspace dashboard aggregations

**Tracker:** https://github.com/nhhthong/oxygen/issues/88
**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-37 (#87)
**Status:** in-review
**New infrastructure:** none
**Files:** apps/api/src/app.module.ts, apps/api/src/dashboard/dashboard.module.ts, apps/api/src/dashboard/dashboard.controller.ts, apps/api/src/dashboard/dashboard.service.ts, apps/api/test/dashboard.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves `GET /api/workspaces/:slug/dashboard?range=7|30|90` returns `packages/shared` `DashboardSummary` metrics from PostgreSQL and `404` for non-members
**Step:** deliver
**Base:** 7bda37e
**Baseline:** green

**What to build:** Real PostgreSQL aggregations for `GET /api/workspaces/:slug/dashboard` supporting 7/30/90-day ranges: 4 stat cards (open, overdue, done in 7 days, active projects), tasks by status, progress per project, workload per person, and recent activity.

- [x] `GET /api/workspaces/:slug/dashboard?range=7|30|90` computes all metrics from PostgreSQL and validates against `packages/shared` schema
- [x] Open/overdue/done counts respect status categories (`backlog`, `unstarted`, `started`, `done`, `canceled`)
- [x] Non-members receive `404` via `WorkspaceMemberGuard`
- [x] Integration test covers range filtering, empty workspace, and multi-project/multi-assignee aggregations

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `GET /api/workspaces/:slug/dashboard?range=7|30|90`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `7bda37e`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Stats, byStatus, projects, workload, activity, empty ws | integration | `dashboard.spec.ts` | `mocks/handlers/dashboard.ts` |
| Default `7`, `30`, `90`, invalid range `400`, non-member `404` | integration | `dashboard.spec.ts` | `packages/shared/src/dashboard.ts` |

## Result

- **Goal & change:** Added `DashboardModule` (`GET /api/workspaces/:slug/dashboard?range=7|30|90`) computing stats, `byStatus`, `projects` progress, `workload`, and `activity` from PostgreSQL behind `AuthGuard` + `WorkspaceMemberGuard`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 6 passed (6), Tests 10 passed (10)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed: single-pass grouping for `projects` and `byStatus`, removed `userId!` assertion, resolved user names for former members, and added `7`/`90`/empty-workspace/`byStatus`/`projects` assertions in `dashboard.spec.ts`.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
