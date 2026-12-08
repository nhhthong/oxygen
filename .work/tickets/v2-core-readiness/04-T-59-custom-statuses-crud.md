# T-59: Custom per-project workflow statuses: create, rename, recategorize, and reorder

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.2
**Blocked by:** T-57
**Tracker:** https://github.com/nhhthong/oxygen/issues/146
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/ProjectStatusesDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can create, rename, recategorize, and reorder project statuses and Kanban columns update to match.
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow Workspace Owners and Admins to customize a project's workflow statuses — creating new statuses (with unique generated slugs), renaming or changing the category of existing statuses, and reordering statuses — exposed through REST endpoints, MSW handlers, and a "Manage statuses" dialog in the project header that updates Kanban columns and task status pickers immediately.

- [ ] Shared Zod contracts define status create, update (`name`, `category`), and reorder (`statusIds`) payloads
- [ ] API endpoints (`POST .../statuses`, `PATCH .../statuses/:statusId`, `PUT .../statuses/reorder`) enforce Owner/Admin permissions (`403` for Member/Guest), lock the project row during mutations, and maintain contiguous `position` ordering
- [ ] MSW handlers mirror status create, update, and reorder in memory
- [ ] "Manage statuses" dialog in the project header lets Owners/Admins add, rename, change category, and reorder statuses (`en`/`vi` i18n), with Kanban columns and task status pickers immediately reflecting the updated order and names

## Test plan (added by /dev:implement-ticket)

## Result
