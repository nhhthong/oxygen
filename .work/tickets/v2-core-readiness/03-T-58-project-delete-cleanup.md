# T-58: Project delete with attachment storage cleanup and confirmation UI

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.1
**Blocked by:** T-57
**Tracker:** https://github.com/nhhthong/oxygen/issues/145
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/src/projects/projects.module.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/DeleteProjectDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can permanently delete a project, all child attachment files are removed from storage (with errors propagated), and the UI redirects to `/[ws]/projects`.
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow Workspace Owners and Admins to permanently delete a project via `DELETE /api/workspaces/:slug/projects/:key` (cascading tasks, statuses, comments, activity, and attachments while removing stored attachment files via `StorageService.delete` and propagating storage errors), with a confirmation dialog in the project header that redirects to the projects list.

- [ ] `DELETE /api/workspaces/:slug/projects/:key` returns `204` for Owners/Admins, `403 forbidden` for Members/Guests, and `404 project_not_found` for missing projects (including concurrent double-delete returning `204` + `404`)
- [ ] Project deletion locks the project row (`FOR UPDATE`), collects all task attachment object keys, removes the project and its child records atomically, and deletes stored files via `StorageService.delete` while logging/propagating storage failures
- [ ] MSW handler deletes the project and all its tasks/comments/activity/attachments cleanly
- [ ] Confirmation dialog in the project header requires explicit confirmation, deletes the project, invalidates project/task/dashboard queries, and navigates to `/[ws]/projects` (`en`/`vi` i18n)

## Test plan (added by /dev:implement-ticket)

## Result
