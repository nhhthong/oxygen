# T-3: Workspace home placeholder with seeded workspace and sample project

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3
**Blocked by:** T-2
**Status:** ready
**Tracker:** #6
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/project.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/home.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: `/acme/home` shows "Acme" and the sample project "Getting started" from `GET /api/workspaces/acme` (200, passes schema); `/nope/home` shows a translated "Workspace not found" state; zero console errors. Vitest: slug schema accepts valid slugs and rejects invalid and reserved ones.
**Step:**
**Base:**
**Baseline:**

**What to build:** Opening `/<workspace>/home` shows the workspace name and its sample project, or a not-found state. This is the arrival point for login and onboarding; the real Home is a later epic.

- [ ] Workspace and Project schemas with only the fields this epic uses
- [ ] Slug format and reserved route names decided and recorded in the schema
- [ ] Fixed fixture: user ada@oxygen.dev, workspace "acme", project "Getting started"

## Test plan (added by /dev:implement-ticket)

## Result
