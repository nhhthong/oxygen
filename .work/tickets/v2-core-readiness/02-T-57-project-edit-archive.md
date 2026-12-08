# T-57: Project edit and archive across API, MSW, and UI

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.1
**Blocked by:** T-56
**Tracker:** https://github.com/nhhthong/oxygen/issues/144
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/api/projects.ts, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/src/components/projects/EditProjectDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/projects.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- projects.spec.ts`, `pnpm --filter @oxygen-pm/web test -- projects.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- project.spec.ts` pass, proving Owner/Admin can edit project metadata and archive a project while Member/Guest receive `403 forbidden`.
**Step:** close
**Base:** d46bc9a
**Baseline:** green (`apps/api`: 12 files / 18 tests passed; `apps/web`: 14 files / 69 tests passed)

**What to build:** Allow Workspace Owners and Admins to edit a project's name, description, status (including archiving), color, lead, and start/end dates via `PATCH /api/workspaces/:slug/projects/:key`, mirrored in MSW and accessible from an "Edit project" dialog in the project header (in `en` and `vi`).

- [x] Shared `UpdateProjectRequest` schema validates editable fields (`name`, `description`, `status`, `color`, `leadId`, `startDate`, `endDate`) while keeping `key` immutable
- [x] `PATCH /api/workspaces/:slug/projects/:key` updates the project for Owners/Admins (validating `leadId` belongs to the workspace), returns `403 forbidden` for Members/Guests, and `404` for unknown projects
- [x] MSW handler mirrors the same contract and role checks (reading `request.json()` before lookup)
- [x] Project header exposes an Edit Project dialog for Owners/Admins that persists changes and reflects updated name, description, status/archived badge, and color immediately (`en`/`vi` i18n)

## Test plan (added by /dev:implement-ticket)

Tier: full (mutates persisted `Project` rows and enforces workspace role trust boundaries)
Seams:
- Shared Zod schema `UpdateProjectRequest` (`packages/shared/src/project.ts`)
- NestJS/PostgreSQL route `PATCH /api/workspaces/:slug/projects/:key`
- MSW handler `PATCH */api/workspaces/:slug/projects/:key`
- Project detail page `/:ws/projects/:key` (`ProjectHeader` + `EditProjectDialog`)

Baseline: `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` at `d46bc9a` (green)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| `UpdateProjectRequest` parses editable fields and strips/ignores `key` | unit / integration | `apps/api/test/projects.spec.ts` & `apps/web/src/mocks/handlers/projects.test.ts` | T-57 criterion 1 (`packages/shared/src/project.ts`) |
| Owner/Admin updates name, description, status (`archived`), color, leadId, startDate, endDate; key stays immutable | integration | `apps/api/test/projects.spec.ts` | T-57 criterion 2 (`R14.1`) |
| Non-member leadId rejected with `400 invalid_lead`; null clears leadId; Member/Guest get `403 forbidden`; outsider/unknown/null-byte key get `404` | integration | `apps/api/test/projects.spec.ts` | T-57 criterion 2 & CLAUDE.md lock/error rules |
| MSW `PATCH /api/workspaces/:slug/projects/:key` mirrors role checks (`MEMBER_MANAGERS`), `400 invalid_lead`, `404 project_not_found`, and `404 workspace_not_found` | unit (MSW) | `apps/web/src/mocks/handlers/projects.test.ts` | T-57 criterion 3 & CLAUDE.md MSW rule |
| Owner edits and archives project from `ProjectHeader` dialog and sees updated name, description, Archived badge, and color immediately; Member does not see Edit button | e2e | `apps/web/e2e/project.spec.ts` | T-57 criterion 4 |
| `en.json` and `vi.json` keys stay in parity | unit | `apps/web/src/i18n/messages.test.ts` | Existing repo i18n invariant |

Not applicable:
- load/stress: no latency or throughput target in R14.1.

## Result

- **Goal:** Enable Workspace Owners and Admins to edit and archive projects across shared schema, NestJS API, MSW mock, and UI (`en`/`vi`).
- **Changes:**
  - `packages/shared/src/project.ts`: added `UpdateProjectRequest` validating `name`, `description`, `status`, `color`, `leadId`, `startDate`, `endDate` (stripping immutable `key`).
  - `apps/api/src/projects/projects.controller.ts` & `projects.service.ts`: added `PATCH /api/workspaces/:slug/projects/:key` guarded by `@RequireWorkspaceRoles(...MEMBER_MANAGERS)`, locking `Workspace FOR SHARE` before validating non-null `leadId` (`400 invalid_lead`) and locking `Project FOR UPDATE` before updating (`404 project_not_found` for unknown or null-byte keys).
  - `apps/web/src/mocks/handlers/projects.ts` & `apps/web/src/api/projects.ts`: added MSW `PATCH` handler (reading `await request.json()` before lookup, mirroring `MEMBER_MANAGERS` and `invalid_lead`) and `useUpdateProject` mutation hook.
  - `apps/web/src/components/projects/EditProjectDialog.tsx`, `ProjectHeader.tsx`, `apps/web/src/app/[ws]/projects/[key]/page.tsx`, `apps/web/messages/{en,vi}.json`: exposed "Edit project" dialog for Owners/Admins using `@astryxdesign/core` components and `en`/`vi` translations.
  - Tests: `apps/api/test/projects.spec.ts`, `apps/web/src/mocks/handlers/projects.test.ts`, `apps/web/e2e/project.spec.ts`.
- **Proof & verdict (`VERIFIED`):**
  - `pnpm lint`: exit 0 (`packages/shared`, `apps/api`, `apps/web`; 0 errors, 2 pre-existing warnings in `tokens.ts`).
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck`: exit 0 (`packages/shared`, `apps/api`, `apps/web`).
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test`: `12 passed (12)`, `19 passed (19)`.
  - `pnpm --filter @oxygen-pm/web test`: `14 passed (14)`, `70 passed (70)` (including `projects.test.ts` and `messages.test.ts`).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e -- project.spec.ts`: `78 passed (3.3m)` (all 5 tests in `e2e/project.spec.ts` passed, including Owner edit/archive and Member hidden button).
- **Review (`review-code`, 4 axes):**
  - **Standards:** 1 warning (`EditProjectDialog` description error status — fixed alongside `endDate` error status), 2 nits.
  - **Spec:** 0 findings.
  - **Impact:** Level 4 proof passed (real + able-to-fail on `Workspace FOR SHARE` -> `Project FOR UPDATE` lock order); Door: two-way.
  - **Adversary (Timing & Inputs):** 0 concurrency failures across 20 rounds on Postgres; fixed inverted `startDate > endDate` validation (schema + API + MSW), null-byte rejection in MSW body, and MSW `removeMember` clearing `project.leadId` — re-verified all probes + API (19/19) + Web (70/70) + lint + typecheck green.
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Inputs).
