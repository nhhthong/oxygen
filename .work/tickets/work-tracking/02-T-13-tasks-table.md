# T-13: All-tasks table with a My tasks view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.1, R9.4, R1.3
**Blocked by:** T-12
**Status:** in-review
**Tracker:** #32
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/src/components/tasks/TaskViewTabs.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Playwright: `/acme/tasks` lists all 120 tasks with key, title, status, priority, assignee name, labels, due date, project; the My tasks view (`?view=mine`) shows only Ada's tasks; zero console errors.
**Step:** deliver
**Base:** T-12 (#44)
**Baseline:** green

**What to build:** `/[ws]/tasks` shows every task in the workspace as a table, with a My tasks view.

- [x] TasksTable reusable with the project column hidden
- [x] Assignee names from the members endpoint
- [x] View held in the URL

## Test plan (added by /dev:implement-ticket)
Tier: light. Playwright `tasks.spec.ts`: 120 rows, decided column headers, project column; My tasks tab sets `?view=mine`, requests `assignee=me`, shows only Ada's rows. Full suite.

## Result
Goal: `/[ws]/tasks` lists all tasks in a table with a My tasks view.
- `TasksTable` (Astryx Table, sortable: key numeric, priority by rank, due date nulls last); project column only when `projects` is passed.
- Tasks page: TabList All / My tasks, view in `?view=`; My tasks uses the existing `assignee=me` query.
- No change to the shared contract or handlers: the T-10 list endpoint already returns all tasks without a limit.
- Titles are plain text until the detail route lands (T-14), so no link prefetches a missing route.
- Proof: `pnpm lint` 0; `pnpm typecheck` ok; `pnpm exec playwright test` 43 passed. VERIFIED.
Applied: test-plan (light), self-review. skip: review-code: tier light.
