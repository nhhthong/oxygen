# T-19: Task grouping and sorting

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.2
**Blocked by:** T-18
**Status:** in-review
**Tracker:** #38
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/components/tasks/groupTasks.ts, apps/web/src/components/tasks/groupTasks.test.ts, apps/web/src/components/tasks/TasksTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: group by status follows status order, by assignee puts Unassigned last, by priority Urgent → None. Playwright: group by status shows sections with counts; sorting by due date flips the order; zero console errors.
**Step:** deliver
**Base:** feat/37-task-filters (T-18)
**Baseline:** green (tasks.spec.ts)

**What to build:** Users group tasks by status, assignee or priority and sort columns (`table-grouped`).

- [x] Grouping and sort in the URL

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest `groupTasks.test.ts`: group keys, section order per field, `?sort=` parse and format round trip. Playwright `tasks.spec.ts`: Group by Status shows each section with its count; the Due date header sorts ascending then descending, both in the URL, kept across reload.

## Result

Goal: group tasks by status, assignee or priority and keep sort and grouping in the URL.
- `groupTasks.ts`: `groupKey`, `groupOrder` (default status order; assignees by name, unassigned last; priority urgent → none), `parseSort`/`formatSort` (`?sort=dueDate`, `?sort=-dueDate`).
- `TasksTable`: Astryx `useTableGroupedRows` with collapsible "<label> (<count>)" sections; sort can be controlled. Cells skip the synthetic header rows, as the Astryx `table-filter` template does.
- Tasks page: "Group by" `Selector`; `?group=` and `?sort=`.
- Proof: `pnpm test` → shared 71, web 34 passed; `pnpm exec playwright test --trace off` → `52 passed`. Verdict: VERIFIED.
- ASK: where does the Group by control sit? -> end of the filter row, a Selector chip like the filters.
- Applied: test-plan (light), test-tdd, self-review of the diff.
