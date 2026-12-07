# T-54: Delete a task from task detail and drawer, with its stored files

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.4
**Blocked by:** T-51, T-52
**Status:** ready
**Tracker:** https://github.com/nhhthong/oxygen/issues/134
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts, apps/web/src/api/tasks.ts, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts, docs/DECISIONS.md
**Proof:** `pnpm --filter @oxygen-pm/api test` covers the permission matrix and cleanup; `pnpm e2e` deletes from the page and from the drawer
**Step:**
**Base:**
**Baseline:**

**What to build:** A person deletes a task after confirming. The task, its comments, activity, attachment rows and stored files are removed for good.

- [ ] `DELETE :key` returns 204 for Owner or Admin on any task and for a Member on a task they created; 403 for another Member and for a Guest; 404 for a non-member
- [ ] One shared rule decides who may delete, used by API, mock and UI; the button is hidden when it says no
- [ ] A confirm dialog precedes the delete; Cancel keeps the task
- [ ] No comment, activity or attachment row remains, and stored files are removed after the database commit; a storage failure is logged and the delete still succeeds
- [ ] A deleted task number is not reused, in the API and in the mock
- [ ] After deleting, the list and board no longer show the task and no 404 is logged

## Test plan (added by /dev:implement-ticket)

## Result
- D-11, confirmed by the owner on 2026-12-07: Owner and Admin any task, a Member their own, a Guest none; permanent, no restore, no bulk delete. Rejected: soft delete (needs a migration and a filter in every query), any member may delete (permanent loss of others work), only Owner and Admin (a Member cannot remove their own mistake).
- No delete tool for MCP or the assistant; no realtime delete event.
