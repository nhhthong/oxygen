# T-25: Dashboard stat cards and range

**Type:** feature
**Parent:** insights
**Requirements:** R7.1, R7.3
**Blocked by:** T-24
**Status:** in-review
**Tracker:** #56
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/api/dashboard.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatCards.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: open, overdue, done-in-range and active-project counts for 7 and 30 days. Playwright: switching the range to 30 days sets `?range=30` and the done card shows the API value; zero console errors.
**Step:** deliver
**Base:** a2cd2d3 (T-24)
**Baseline:** green (dashboard.spec.ts)

**What to build:** Four stat cards (open, overdue, done in the range, active projects) and a 7 / 30 / 90 day range control kept in the URL.

- [x] Range defaults to 7 days
- [x] Overdue means open with a due date before today

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: `DashboardQuery` defaults to 7 and takes only 7/30/90; `summarizeDashboard` counts open, overdue (due before today, not today; done and canceled never overdue), done within 7 vs 30 days, active projects. Playwright: the four tiles show the API's numbers for 7 days; the 30-day segment sets `?range=30` and the done tile shows the 30-day value; reload keeps it.

## Result

Goal: four stat cards and a 7 / 30 / 90 day range on the Dashboard.
- Contract: `DashboardRange`, `DashboardQuery {range = 7}`, `DashboardSummary` gains `range` and `stats {open, overdue, doneInRange, activeProjects}`.
- Mock: `summarizeDashboard(tasks, projects, range, now)`; the endpoint reads `?range=`.
- UI: `StatCards` (tiles of the Astryx `dashboard` template); range `SegmentedControl` in the header, `?range=` via `history.replaceState`; `keepPreviousData` keeps numbers on screen while a range loads.
- Found while building: at 360 px the status chart dropped 3 of 5 axis labels; charts now get 480 px cells and `maxTicks` equal to the categories.
- Proof: `pnpm test` → shared 78, web 46 passed; `pnpm exec playwright test --trace off` → `58 passed`. Verdict: VERIFIED.
- ASK: what dates "done in range"? -> a done task's `updatedAt`: tasks keep no completion time in phase 1; the backend can add one.
- ASK: does the range change open/overdue/active? -> no, those are counts as of now; only done (and T-27's activity) follow the range.
- Applied: test-plan (light), test-tdd, self-review of the diff.
