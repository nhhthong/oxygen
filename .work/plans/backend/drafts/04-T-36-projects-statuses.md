# T-36: Projects, project members, and default task statuses

**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-35
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/projects/projects.module.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/test/projects.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves `POST/GET /api/workspaces/:slug/projects` and `GET /:key` create 6 default statuses, populate `ProjectMember`, return `409 project_key_taken` on duplicate key, and return `404` for non-members
**Step:**
**Base:**
**Baseline:**

**What to build:** Real project and per-project task status persistence in PostgreSQL, creating the 6 default statuses (`Backlog`, `Todo`, `In Progress`, `In Review`, `Done`, `Canceled`) and `ProjectMember` rows while keeping every project readable by workspace members.

- [ ] `Project`, `ProjectMember`, and `TaskStatus` Prisma models are migrated
- [ ] `POST /api/workspaces/:slug/projects` creates the project with 6 default statuses, populates `ProjectMember`, and returns `409 project_key_taken` on duplicate key
- [ ] `GET /api/workspaces/:slug/projects` and `GET /api/workspaces/:slug/projects/:key` return `packages/shared`-compliant payloads with open task count and progress
- [ ] Non-members receive `404` via `WorkspaceMemberGuard`

## Test plan (added by /dev:implement-ticket)

## Result
