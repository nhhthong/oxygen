# T-3: Workspace home placeholder with seeded workspace and sample project

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3
**Blocked by:** T-2
**Status:** in-review
**Tracker:** #6
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/project.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/workspaces.ts, packages/shared/src/index.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/home.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: `/acme/home` shows "Acme" and the sample project "Getting started" from `GET /api/workspaces/acme` (200, passes schema); `/nope/home` shows a translated "Workspace not found" state; zero console errors. Vitest: slug schema accepts valid slugs and rejects invalid and reserved ones.
**Step:** deliver
**Base:** 4416b22
**Baseline:** green

**What to build:** Opening `/<workspace>/home` shows the workspace name and its sample project, or a not-found state. This is the arrival point for login and onboarding; the real Home is a later epic.

- [x] Workspace and Project schemas with only the fields this epic uses
- [x] Slug format and reserved route names decided and recorded in the schema
- [x] Fixed fixture: user ada@oxygen.dev, workspace "acme", project "Getting started"

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Vitest `packages/shared/src/workspace.test.ts`: slug accepts/rejects (values from the ticket proof and D-2).
- Playwright `e2e/home.spec.ts`: `/acme/home` 200 body passes `WorkspaceHome`, shows "Acme" and "Getting started"; `/nope/home` shows "Workspace not found" with a link to `/`.

## Result

Goal: `/<workspace>/home` shows the workspace and its sample project, or a not-found state.
Changed: shared `Workspace`, `WorkspaceSlug` (with `RESERVED_SLUGS`), `WorkspaceRole`, `Project`, `WorkspaceHome`; mock fixtures (ada, acme, "Getting started"); `GET /api/workspaces/:slug` handler; placeholder page with loading, not-found and error states.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; shared Vitest 33 passed; Playwright 8 passed. Verdict: VERIFIED.
Decisions: D-2 (slug rules). The not-found spec allows exactly its own `/api/workspaces/nope` 404 console line.
Applied: test-plan (tier light), self-review of the diff.
skip: review-code: tier light.
