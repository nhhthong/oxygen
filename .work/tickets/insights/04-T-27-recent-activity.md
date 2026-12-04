# T-27: Dashboard recent activity

**Type:** feature
**Parent:** insights
**Requirements:** R7.2, R7.3
**Blocked by:** T-25
**Status:** ready
**Tracker:** #58
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/RecentActivity.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: activity limited to the range, newest first, at most 20. Playwright: the list shows the newest entry first with actor, task key and action; an agent entry is marked via agent; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** A list of the workspace's latest task activity within the range; each entry links to its task.

- [ ] Entries made through MCP show a via agent mark

## Test plan (added by /dev:implement-ticket)

## Result
