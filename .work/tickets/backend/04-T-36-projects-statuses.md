# T-36: Projects, project members, and default task statuses

**Tracker:** https://github.com/nhhthong/oxygen/issues/86
**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-35 (#85)
**Status:** in-review
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/common/workspace-member.guard.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/projects/projects.module.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/test/projects.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves `POST/GET /api/workspaces/:slug/projects` and `GET /:key` create 6 default statuses, populate `ProjectMember`, return `409 project_key_taken` on duplicate key, and return `404` for non-members
**Step:** deliver
**Base:** a67f69f
**Baseline:** green

**What to build:** Real project and per-project task status persistence in PostgreSQL, creating the 6 default statuses (`Backlog`, `Todo`, `In Progress`, `In Review`, `Done`, `Canceled`) and `ProjectMember` rows while keeping every project readable by workspace members.

- [x] `Project`, `ProjectMember`, and `TaskStatus` Prisma models are migrated
- [x] `POST /api/workspaces/:slug/projects` creates the project with 6 default statuses, populates `ProjectMember`, and returns `409 project_key_taken` on duplicate key
- [x] `GET /api/workspaces/:slug/projects` and `GET /api/workspaces/:slug/projects/:key` return `packages/shared`-compliant payloads with open task count and progress
- [x] Non-members receive `404` via `WorkspaceMemberGuard`

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `POST /api/workspaces/:slug/projects`, `GET /api/workspaces/:slug/projects`, `GET /api/workspaces/:slug/projects/:key`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `a67f69f`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Create project with 6 default statuses & unused color | integration | `projects.spec.ts` | `mocks/handlers/projects.ts` |
| Duplicate key `409 project_key_taken`, missing/null-byte key `404`, concurrent colors | integration | `projects.spec.ts` | `packages/shared/src/project.ts` |
| Non-member `404` | integration | `projects.spec.ts` | `WorkspaceMemberGuard` |

## Result

- **Goal & change:** Added `TaskStatus` model and `ProjectsModule` (`POST/GET /api/workspaces/:slug/projects`, `GET /:key`), seeded `DEFAULT_TASK_STATUSES` on both `WorkspacesService` (`GS`) and `ProjectsService`, and guarded all routes with `WorkspaceMemberGuard`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 4 passed (4), Tests 8 passed (8)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed: returned `id: s.slug` for `TaskStatus` to match `TasksTable.tsx` `statusRank`, locked `Workspace` row (`FOR UPDATE`) during project creation so concurrent creates pick distinct colors, guarded `:key` and `:slug` against `%00` null bytes (`404` instead of `500`), and extracted `toProjectSummary`.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
