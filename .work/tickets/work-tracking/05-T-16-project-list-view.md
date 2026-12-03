# T-16: Project page List view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.1, R1.4
**Blocked by:** T-13, T-15
**Status:** ready
**Tracker:** #35
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/project.spec.ts
**Proof:** Playwright: clicking OXY in the projects table opens `/acme/projects/OXY` with a header, List/Board tabs and only OXY tasks without a project column; a row opens the drawer; `/acme/projects/NOPE` shows not-found; zero console errors beyond the expected 404.
**Step:**
**Base:**
**Baseline:**

**What to build:** A project page shows its header and its tasks as a list.

- [ ] `ProjectDetail` with the project's statuses (default set, R1.4); `GET /api/workspaces/:slug/projects/:key`

## Test plan (added by /dev:implement-ticket)

## Result
