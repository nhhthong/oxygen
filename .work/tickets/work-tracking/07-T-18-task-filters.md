# T-18: Task filters and search

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.2
**Blocked by:** T-13
**Status:** ready
**Tracker:** #37
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskFilters.tsx, apps/web/src/components/tasks/filterTasks.ts, apps/web/src/components/tasks/filterTasks.test.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: `filterTasks` by status, priority, assignee, label, project and text on key + title. Playwright: priority Urgent plus a search narrow the rows; state survives in the URL; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Users narrow the task list by status, priority, assignee, label and project, and by text search (`table-filter`).

- [ ] Client-side on the loaded list

## Test plan (added by /dev:implement-ticket)

## Result
