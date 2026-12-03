# T-13: All-tasks table with a My tasks view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.1, R9.4, R1.3
**Blocked by:** T-12
**Status:** ready
**Tracker:** #32
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/src/components/tasks/TaskViewTabs.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Playwright: `/acme/tasks` lists all 120 tasks with key, title, status, priority, assignee name, labels, due date, project; the My tasks view (`?view=mine`) shows only Ada's tasks; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** `/[ws]/tasks` shows every task in the workspace as a table, with a My tasks view.

- [ ] TasksTable reusable with the project column hidden
- [ ] Assignee names from the members endpoint
- [ ] View held in the URL

## Test plan (added by /dev:implement-ticket)

## Result
