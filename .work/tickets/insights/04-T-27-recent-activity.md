# T-27: Dashboard recent activity

**Type:** feature
**Parent:** insights
**Requirements:** R7.2, R7.3
**Blocked by:** T-25
**Status:** in-review
**Tracker:** #58
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/RecentActivity.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: activity limited to the range, newest first, at most 20. Playwright: the list shows the newest entry first with actor, task key and action; an agent entry is marked via agent; zero console errors.
**Step:** deliver
**Base:** 7d37489 (T-26)
**Baseline:** green (dashboard.spec.ts)

**What to build:** A list of the workspace's latest task activity within the range; each entry links to its task.

- [x] Entries made through MCP show a via agent mark

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: activity stays within the range, newest first, 20 at most, with the task key and actor name of its source. Playwright: at 90 days 20 entries; the first shows actor, action and task key; via-agent badges match the API; an entry opens its task drawer.

## Result

Goal: recent task activity within the range on the Dashboard.
- Contract: `DashboardSummary.activity [{id, type, viaAgent, createdAt, taskKey, taskTitle, actorName}]`.
- Mock: `recentActivity` over the workspace's tasks, bounded by the range, newest first, 20 at most.
- UI: `RecentActivity` card: "<actor> <action> <KEY title>" linking to the task (drawer), relative `Timestamp`, purple "via agent" badge as on the task page; empty text for a quiet range.
- Proof: `pnpm test` → shared 78, web 49 passed; `pnpm exec playwright test --trace off` → `60 passed`; `pnpm typecheck` clean. Verdict: VERIFIED.
- Applied: test-plan (light), test-tdd, self-review of the diff.
