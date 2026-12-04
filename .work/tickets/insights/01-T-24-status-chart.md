# T-24: Dashboard tasks-by-status chart

**Type:** feature
**Parent:** insights
**Requirements:** R7.2
**Blocked by:** None (can start immediately)
**Status:** ready
**Tracker:** #55
**New infrastructure:** charting library: `@astryxdesign/charts` canary if a prototype renders it with Astryx 0.7.17 and React 19.3 without console errors; else Recharts (DECISIONS fallback)
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/dashboard.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/package.json, pnpm-lock.yaml, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts, docs/DECISIONS.md
**Proof:** Vitest: summary counts tasks per status category. Playwright: `/acme/dashboard` shows the tasks-by-status chart whose counts match `GET /api/workspaces/acme/dashboard`; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** The Dashboard page replaces its placeholder with a chart of the workspace's tasks by status.

- [ ] Chart library chosen by a prototype; the choice and rejected option recorded in docs/DECISIONS.md and a D-n note
- [ ] Chart has an accessible text alternative (counts per status)

## Test plan (added by /dev:implement-ticket)

## Result
