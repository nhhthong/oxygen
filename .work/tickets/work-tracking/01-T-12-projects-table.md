# T-12: Projects table with lead, progress and open tasks

**Type:** feature
**Parent:** work-tracking
**Requirements:** R1.1, R1.2, R8.1
**Blocked by:** None (can start immediately)
**Status:** in-review
**Tracker:** #31
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, packages/shared/src/project.test.ts, packages/shared/src/workspace.ts, apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/projects.ts, apps/web/src/api/members.ts, apps/web/src/app/[ws]/projects/page.tsx, apps/web/src/components/projects/ProjectsTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** Vitest: Project schema with the R1.2 fields; progress = done ÷ (all − canceled), open count uses `isOpenStatus`; seed has a project-member table and at least one non-active project. Playwright: signed-in `/acme/projects` shows 4 rows with name, lead name, progress %, open tasks, status, end date; zero console errors.
**Step:** deliver
**Base:** c8baa7f
**Baseline:** green

**What to build:** The Projects page lists every project of the workspace in a table with its lead, progress and open work.

- [x] Project gains icon/color, description, lead, members, start/end date (R1.2); a project-member table in the mock db (R1.1)
- [x] `GET /api/workspaces/:slug/projects` returns project summaries (progress %, open tasks)
- [x] `GET /api/workspaces/:slug/members` returns workspace members with roles
- [x] Projects table from the Astryx `table` template replaces the placeholder

## Test plan (added by /dev:implement-ticket)
Tier: light. Vitest: `project.test.ts` (fields, colour, dates, whole-percent progress), `handlers/projects.test.ts` (progress and open count, 0 % case, members from the table), `seed.test.ts` (member table, statuses). Playwright: `projects.spec.ts`; full suite.

## Result
Goal: `/[ws]/projects` lists projects with lead, progress, open tasks, status, end date.
- Project gains color, description, leadId, memberIds, startDate, endDate; `DateOnly` moved to project.ts. `ProjectSummary`, `ProjectList`, `WorkspaceMember`, `MemberList`.
- Mock: project-member table, `toProject`, `summarize`; `GET /projects`, `GET /members`.
- UI: `ProjectsTable` (Astryx Table, sortable; key badge on the project colour, ProgressBar, StatusDot).
- Proof: `pnpm lint` 0; `pnpm typecheck` ok; `pnpm test` shared 70, web 17 passed; `pnpm exec playwright test` 41 passed. VERIFIED.
- ASK: "icon/color" (R1.2) -> one `color`; the key shown on that colour is the icon. No icon picker in phase 1.
- Seed statuses are random per task, so a completed project can still show open tasks; acceptable for mock data.
Applied: test-plan (light), self-review. skip: review-code: tier light.
