# T-12: Projects table with lead, progress and open tasks

**Type:** feature
**Parent:** work-tracking
**Requirements:** R1.1, R1.2, R8.1
**Blocked by:** None (can start immediately)
**Status:** ready
**Tracker:** #31
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, packages/shared/src/project.test.ts, packages/shared/src/workspace.ts, apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/projects.ts, apps/web/src/api/members.ts, apps/web/src/app/[ws]/projects/page.tsx, apps/web/src/components/projects/ProjectsTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** Vitest: Project schema with the R1.2 fields; progress = done ÷ (all − canceled), open count uses `isOpenStatus`; seed has a project-member table and at least one non-active project. Playwright: signed-in `/acme/projects` shows 4 rows with name, lead name, progress %, open tasks, status, end date; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** The Projects page lists every project of the workspace in a table with its lead, progress and open work.

- [ ] Project gains icon/color, description, lead, members, start/end date (R1.2); a project-member table in the mock db (R1.1)
- [ ] `GET /api/workspaces/:slug/projects` returns project summaries (progress %, open tasks)
- [ ] `GET /api/workspaces/:slug/members` returns workspace members with roles
- [ ] Projects table from the Astryx `table` template replaces the placeholder

## Test plan (added by /dev:implement-ticket)

## Result
