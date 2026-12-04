# T-26: Dashboard progress per project and workload per person

**Type:** feature
**Parent:** insights
**Requirements:** R7.2
**Blocked by:** T-24
**Status:** ready
**Tracker:** #57
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/ProjectProgressChart.tsx, apps/web/src/components/dashboard/WorkloadChart.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: open tasks per person, unassigned counted apart. Playwright: the progress chart lists the 4 projects with their percent; the workload chart lists each member with open tasks; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Two charts: progress of each project, and open tasks per person.

- [ ] Progress uses the same rule as the Projects list

## Test plan (added by /dev:implement-ticket)

## Result
