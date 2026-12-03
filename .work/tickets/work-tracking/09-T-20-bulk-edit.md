# T-20: Bulk change of status or assignee

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.3
**Blocked by:** T-13
**Status:** ready
**Tracker:** #39
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/components/tasks/BulkBar.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: bulk update sets status per task and logs one activity each. Playwright: select 3 rows, set assignee, rows show the new name; reload resets; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Users select several tasks and change their status or assignee at once.

- [ ] `BulkUpdateTasksRequest`; `PATCH /api/workspaces/:slug/tasks`

## Test plan (added by /dev:implement-ticket)

## Result
