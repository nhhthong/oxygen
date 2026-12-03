# T-14: Task detail page on direct URL

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.6, R9.7
**Blocked by:** T-13
**Status:** in-review
**Tracker:** #33
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/tasks/[key]/page.tsx, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** Playwright: direct `/acme/tasks/OXY-1` renders title, description, attachments (FileInput, UI only: a chosen file is listed), comments, activity with a "via agent" tag, and the properties column; an unknown key shows a not-found state; zero console errors beyond the expected 404.
**Step:** deliver
**Base:** T-13 (#45)
**Baseline:** green

**What to build:** Opening a task URL shows the full task: description, attachments, comments and activity on the left, properties on the right (`work-item-detail`).

- [x] `TaskDetail` contract {task, comments, activity}; `GET /api/workspaces/:slug/tasks/:key`
- [x] Description rendered read-only as Markdown
- [x] Attachments never leave the browser

## Test plan (added by /dev:implement-ticket)
Tier: light. Playwright `task-detail.spec.ts`: direct URL shows title, description, activity count, properties; a chosen file is listed; list title links to the page; unknown key shows not-found. Full suite.

## Result
Goal: `/[ws]/tasks/[key]` shows the full task (`work-item-detail`).
- Shared `TaskDetail`; mock `GET /api/workspaces/:slug/tasks/:key` (404 `task_not_found`); `useTask`.
- `TaskDetail` component (reused by the drawer in T-15): header, Markdown description, FileInput dropzone (UI only, 25 MB limit), activity timeline with comments and a "via agent" badge, properties in a side panel.
- Task titles in `TasksTable` now link to the detail.
- Proof: `pnpm lint` 0; `pnpm typecheck` ok; `pnpm test` shared 70, web 17; `pnpm exec playwright test` 46 passed. VERIFIED.
Applied: test-plan (light), self-review. skip: review-code: tier light.
