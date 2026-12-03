# T-16: Project page List view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.1, R1.4
**Blocked by:** T-13, T-15
**Status:** in-review
**Tracker:** #35
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/seed.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/project.spec.ts
**Proof:** Playwright: clicking OXY in the projects table opens `/acme/projects/OXY` with a header, List/Board tabs and only OXY tasks without a project column; a row opens the drawer; `/acme/projects/NOPE` shows not-found; zero console errors beyond the expected 404.
**Step:** deliver
**Base:** T-15
**Baseline:** green

**What to build:** A project page shows its header and its tasks as a list.

- [x] `ProjectDetail` with the project's statuses (default set, R1.4); `GET /api/workspaces/:slug/projects/:key`

## Test plan (added by /dev:implement-ticket)
Tier: light. Vitest: `TaskListQuery` takes a project key. Playwright `project.spec.ts`: from the projects table to `/acme/projects/OXY`, request `?project=OXY`, only OXY rows, no project column, a row opens the drawer; unknown key not-found. Full suite.

## Result
Goal: a project page shows its header and its tasks as a list.
- Shared `ProjectDetail {project, statuses}` (in task.ts, next to `TaskStatus`); `TaskListQuery.project`.
- Mock: projects carry their statuses (default set, R1.4); `GET /projects/:key` (404 `project_not_found`); task list filters by project.
- UI: `ProjectHeader` (key badge on the colour, name, status, description) and `TasksTable` without the project column. List/Board tabs come with the board (T-17).
- Proof: `pnpm test` shared 71, web 17; `pnpm lint` 0; `pnpm typecheck` ok; `pnpm exec playwright test` 49 passed. VERIFIED.
Applied: test-plan (light), self-review. skip: review-code: tier light.
