# T-19: Task grouping and sorting

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.2
**Blocked by:** T-18
**Status:** ready
**Tracker:** #38
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/groupTasks.ts, apps/web/src/components/tasks/groupTasks.test.ts, apps/web/src/components/tasks/TasksTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: group by status follows status order, by assignee puts Unassigned last, by priority Urgent → None. Playwright: group by status shows sections with counts; sorting by due date flips the order; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Users group tasks by status, assignee or priority and sort columns (`table-grouped`).

- [ ] Grouping and sort in the URL

## Test plan (added by /dev:implement-ticket)

## Result
