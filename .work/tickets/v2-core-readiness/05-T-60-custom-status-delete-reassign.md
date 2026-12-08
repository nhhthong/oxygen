# T-60: Delete custom workflow status with atomic task reassignment

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.2
**Blocked by:** T-59
**Tracker:** https://github.com/nhhthong/oxygen/issues/147
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectStatusesDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving deleting the last status returns `409 last_status`, deleting a status with tasks requires and applies `replacementStatusId` atomically, and Kanban/task lists reflect reassigned tasks.
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow Workspace Owners and Admins to delete a custom workflow status on a project via `DELETE /api/workspaces/:slug/projects/:key/statuses/:statusId`, rejecting deletion of the final remaining status (`409 last_status`) and requiring a same-project `replacementStatusId` whenever tasks currently use that status (reassigning them atomically under row lock before deleting the status), with matching MSW and dialog UI support.

- [ ] Deleting the only remaining status on a project returns `409 last_status`
- [ ] Deleting a status that still has tasks without a valid same-project `replacementStatusId` returns `409 status_in_use`; supplying a valid `replacementStatusId` locks affected task rows (`FOR UPDATE`), moves them to the replacement status, and deletes the status atomically
- [ ] MSW handler enforces `409 last_status` and `replacementStatusId` reassignment identically
- [ ] "Manage statuses" dialog lets Owners/Admins delete an unused status directly or choose a replacement status when tasks exist (`en`/`vi` i18n), updating Kanban and task lists cleanly

## Test plan (added by /dev:implement-ticket)

## Result
