# T-20: Bulk change of status or assignee

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.3
**Blocked by:** T-13
**Status:** in-review
**Tracker:** #39
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/components/tasks/BulkBar.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: bulk update sets status per task and logs one activity each. Playwright: select 3 rows, set assignee, rows show the new name; reload resets; zero console errors.
**Step:** deliver
**Base:** feat/38-task-grouping (T-19)
**Baseline:** green (tasks.spec.ts)

**What to build:** Users select several tasks and change their status or assignee at once.

- [x] `BulkUpdateTasksRequest`; `PATCH /api/workspaces/:slug/tasks`

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: `BulkUpdateTasksRequest` needs a task and a change; mock `bulkUpdate` sets each task's status from its own project, logs one activity per changed task, logs nothing for an unchanged value, and rejects an unknown task, status or assignee without changing anything. Playwright: tick 3 rows, set assignee, the rows show the name and the selection clears; reload resets.

## Result

Goal: change the status or assignee of several tasks at once.
- Contract: `BulkUpdateTasksRequest {taskIds 1–500, statusId?, assigneeId? (null unassigns)}`, at least one change; answers `TaskList`.
- Mock: `PATCH /api/workspaces/:slug/tasks` through a pure `bulkUpdate`: all or nothing; 404 `task_not_found`, 400 `invalid_status` / `invalid_assignee`; one `status_changed` or `assigned` activity per real change.
- UI: Astryx `useTableSelection` checkboxes in `TasksTable` (header rows not selectable); `BulkBar` (`TableSelectionToolbar` with Set status and Set assignee selectors) sticks to the top of the table; it applies only to selected rows still shown; an error Banner keeps the selection for a retry; `useBulkUpdateTasks` refetches the workspace's task queries.
- Proof: `pnpm test` → shared 72, web 37 passed; `pnpm exec playwright test --trace off` → `53 passed`. Verdict: VERIFIED.
- Found while building: the bar first rendered above the scrolled rows, out of sight; made sticky. Swapping the table's parent when the bar appears would remount it; one parent always.
- ASK: status in a bulk change by id or name? -> id: default ids are shared by every project and the mock rejects an id a project lacks.
- Applied: test-plan (light), test-tdd, self-review of the diff.
