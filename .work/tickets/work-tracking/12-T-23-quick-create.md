# T-23: Top bar quick create task

**Type:** feature
**Parent:** work-tracking
**Requirements:** R3.3
**Blocked by:** T-14
**Status:** ready
**Tracker:** #42
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/components/shell/AppFrame.tsx, apps/web/src/components/shell/QuickCreateTask.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/shell.spec.ts
**Proof:** Vitest: a new task gets key OXY-(max+1), status Todo and a created activity. Playwright: from `/acme/home` quick create a task in OXY → it shows in `/acme/tasks` and opens at its URL; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** A top-bar button creates a task from anywhere.

- [ ] `CreateTaskRequest`; `POST /api/workspaces/:slug/tasks`

## Test plan (added by /dev:implement-ticket)

## Result
