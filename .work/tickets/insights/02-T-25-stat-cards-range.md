# T-25: Dashboard stat cards and range

**Type:** feature
**Parent:** insights
**Requirements:** R7.1, R7.3
**Blocked by:** T-24
**Status:** ready
**Tracker:** #56
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/api/dashboard.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatCards.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: open, overdue, done-in-range and active-project counts for 7 and 30 days. Playwright: switching the range to 30 days sets `?range=30` and the done card shows the API value; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Four stat cards (open, overdue, done in the range, active projects) and a 7 / 30 / 90 day range control kept in the URL.

- [ ] Range defaults to 7 days
- [ ] Overdue means open with a due date before today

## Test plan (added by /dev:implement-ticket)

## Result
