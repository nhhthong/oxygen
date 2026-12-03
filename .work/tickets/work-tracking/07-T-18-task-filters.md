# T-18: Task filters and search

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.2
**Blocked by:** T-13
**Status:** in-review
**Tracker:** #37
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskFilters.tsx, apps/web/src/components/tasks/filterTasks.ts, apps/web/src/components/tasks/filterTasks.test.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/tasks.spec.ts
**Proof:** Vitest: `filterTasks` by status, priority, assignee, label, project and text on key + title. Playwright: priority Urgent plus a search narrow the rows; state survives in the URL; zero console errors.
**Step:** deliver
**Base:** feat/36-kanban (T-17)
**Baseline:** green (tasks.spec.ts)

**What to build:** Users narrow the task list by status, priority, assignee, label and project, and by text search (`table-filter`).

- [x] Client-side on the loaded list

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest `filterTasks.test.ts`: each field alone, unassigned as `none`, search on key and title (case, outer spaces), AND of filters, URL parsing drops a bad priority, status option order. Playwright `tasks.spec.ts`: Priority Urgent then a typed search word narrow the rows, the URL holds both, reload keeps them, a miss shows the empty text.

## Result

Goal: narrow the workspace task list by status, priority, assignee, label, project and text.
- `filterTasks.ts`: pure `filterTasks`, `parseTaskFilters` (URL → filters), `statusNames`. Status filters by name, so one choice spans every project.
- `TaskFilters.tsx`: `table-filter` row (search `TextInput` and one `Selector` chip per field, `Field: value` when set).
- Tasks page: filters live in URL params next to `view`; "N of M tasks" count; empty text when nothing matches.
- Proof: `pnpm test` → shared 71 passed, web 27 passed; `pnpm exec playwright test --trace off` → `51 passed`. Verdict: VERIFIED.
- Found while building: a URL-controlled search box dropped keystrokes ("calculate the" became "e"). Fixed with local state; recorded as N-3; the e2e types key by key to guard it.
- ASK: filter status by id or name? -> name: ids differ per project and the workspace view spans projects.
- Applied: test-plan (light), test-tdd, self-review of the diff.
