# T-57: Project edit and archive across API, MSW, and UI

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.1
**Blocked by:** T-56
**Tracker:** https://github.com/nhhthong/oxygen/issues/144
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/EditProjectDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can edit project metadata and archive a project while Member/Guest receive `403 forbidden`.
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow Workspace Owners and Admins to edit a project's name, description, status (including archiving), color, lead, and start/end dates via `PATCH /api/workspaces/:slug/projects/:key`, mirrored in MSW and accessible from an "Edit project" dialog in the project header (in `en` and `vi`).

- [ ] Shared `UpdateProjectRequest` schema validates editable fields (`name`, `description`, `status`, `color`, `leadId`, `startDate`, `endDate`) while keeping `key` immutable
- [ ] `PATCH /api/workspaces/:slug/projects/:key` updates the project for Owners/Admins (validating `leadId` belongs to the workspace), returns `403 forbidden` for Members/Guests, and `404` for unknown projects
- [ ] MSW handler mirrors the same contract and role checks (reading `request.json()` before lookup)
- [ ] Project header exposes an Edit Project dialog for Owners/Admins that persists changes and reflects updated name, description, status/archived badge, and color immediately (`en`/`vi` i18n)

## Test plan (added by /dev:implement-ticket)

## Result
