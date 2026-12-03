# T-22: New project dialog

**Type:** feature
**Parent:** work-tracking
**Requirements:** R8.2, R1.4, R1.1
**Blocked by:** T-12
**Status:** ready
**Tracker:** #41
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, packages/shared/src/project.test.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/NewProjectDialog.tsx, apps/web/src/app/[ws]/projects/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** Vitest: create request rejects a bad key; the handler answers 409 for OXY and gives a new project the default statuses and the creator as member. Playwright: create "Design" (DSN) → row in the table and in the side nav; reload drops it; zero console errors beyond the expected 409.
**Step:**
**Base:**
**Baseline:**

**What to build:** "New project" opens a dialog that creates a project with the default statuses.

- [ ] `CreateProjectRequest`; `POST /api/workspaces/:slug/projects`

## Test plan (added by /dev:implement-ticket)

## Result
