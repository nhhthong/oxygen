# T-23: Top bar quick create task

**Type:** feature
**Parent:** work-tracking
**Requirements:** R3.3
**Blocked by:** T-14
**Status:** in-review
**Tracker:** #42
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/api/tasks.ts, apps/web/src/components/shell/AppFrame.tsx, apps/web/src/components/shell/QuickCreateTask.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/shell.spec.ts
**Proof:** Vitest: a new task gets key OXY-(max+1), status Todo and a created activity. Playwright: from `/acme/home` quick create a task in OXY → it shows in `/acme/tasks` and opens at its URL; zero console errors.
**Step:** deliver
**Base:** feat/41-new-project (T-22)
**Baseline:** green (shell.spec.ts)

**What to build:** A top-bar button creates a task from anywhere.

- [x] `CreateTaskRequest`; `POST /api/workspaces/:slug/tasks`

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: `CreateTaskRequest` trims and defaults, rejects a blank title; mock `createTask` gives OXY-(max+1), status Todo, a `created` activity, and rejects an unknown project or non-member assignee. Playwright `shell.spec.ts`: from Home, New task in Oxygen Web → URL `/acme/tasks/OXY-n` with the task shown; via the side nav (client-side, so the mock db survives) the row is in Tasks with status Todo.

## Result

Goal: create a task from the top bar anywhere in the workspace.
- Contract: `CreateTaskRequest {projectId, title (trimmed 1–200), priority = none, assigneeId = null}`; `POST /tasks` answers the `Task` (201).
- Mock: `createTask` (next key of the project, first `unstarted` status, `created` activity).
- UI: "New task" button in the top bar; `QuickCreateTask` dialog (project among active and paused ones, title, priority, assignee); on success it navigates to the task, which the intercepting route opens as the drawer; `useCreateTask` refetches the workspace's queries.
- Proof: `pnpm test` green; `pnpm exec playwright test --trace off` → `56 passed`. Verdict: VERIFIED.
- ASK: which projects can take a new task? -> active and paused; completed and archived are left out.
- ASK: after create, where to? -> open the task (drawer over the current page), so the user sees it at once.
- Applied: test-plan (light), test-tdd, self-review of the diff.
