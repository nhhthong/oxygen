# T-38: Workspace dashboard aggregations

**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-37
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/src/dashboard/dashboard.module.ts, apps/api/src/dashboard/dashboard.controller.ts, apps/api/src/dashboard/dashboard.service.ts, apps/api/test/dashboard.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves `GET /api/workspaces/:slug/dashboard?range=7|30|90` returns `packages/shared` `Dashboard` metrics from PostgreSQL and `404` for non-members
**Step:**
**Base:**
**Baseline:**

**What to build:** Real PostgreSQL aggregations for `GET /api/workspaces/:slug/dashboard` supporting 7/30/90-day ranges: 4 stat cards (open, overdue, done in 7 days, active projects), tasks by status, progress per project, workload per person, and recent activity.

- [ ] `GET /api/workspaces/:slug/dashboard?range=7|30|90` computes all metrics from PostgreSQL and validates against `packages/shared` schema
- [ ] Open/overdue/done counts respect status categories (`backlog`, `unstarted`, `started`, `done`, `canceled`)
- [ ] Non-members receive `404` via `WorkspaceMemberGuard`
- [ ] Integration test covers range filtering, empty workspace, and multi-project/multi-assignee aggregations

## Test plan (added by /dev:implement-ticket)

## Result
