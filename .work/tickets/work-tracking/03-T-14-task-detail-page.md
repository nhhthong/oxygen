# T-14: Task detail page on direct URL

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.6, R9.7
**Blocked by:** T-13
**Status:** ready
**Tracker:** #33
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/tasks/[key]/page.tsx, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** Playwright: direct `/acme/tasks/OXY-1` renders title, description, attachments (FileInput, UI only: a chosen file is listed), comments, activity with a "via agent" tag, and the properties column; an unknown key shows a not-found state; zero console errors beyond the expected 404.
**Step:**
**Base:**
**Baseline:**

**What to build:** Opening a task URL shows the full task: description, attachments, comments and activity on the left, properties on the right (`work-item-detail`).

- [ ] `TaskDetail` contract {task, comments, activity}; `GET /api/workspaces/:slug/tasks/:key`
- [ ] Description rendered read-only as Markdown
- [ ] Attachments never leave the browser

## Test plan (added by /dev:implement-ticket)

## Result
