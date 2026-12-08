# T-72: Private projects, ProjectMember CRUD, and REST/MSW access isolation (D-13)

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.2
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/181
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/project.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/projects.spec.ts, apps/api/test/tasks.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/projects.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- projects.spec.ts tasks.spec.ts`, and `pnpm --filter @oxygen-pm/web test -- projects.test.ts` pass, proving private projects enforce D-13 (Owner implicit override; Admin/Member/Guest require explicit `ProjectMember`), manage project members, and return `404` to unauthorized users across projects, tasks, and files.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add `Project.visibility` (`'workspace' | 'private'`, default `'workspace'`), shared `canAccessProject` helper (`D-13`: only Workspace Owners have implicit access to `private` projects; Admins, Members, and Guests require an explicit `ProjectMember` row), project member CRUD (`GET`/`POST`/`DELETE /api/workspaces/:slug/projects/:key/members`), and `404` isolation for private projects across `ProjectsService`, `TasksService`, `FilesController`, and MSW.

- [ ] Prisma schema adds `Project.visibility String @default("workspace")` and applies cleanly via `prisma db push`
- [ ] Shared `packages/shared/src/project.ts` exports `ProjectVisibility`, `ProjectMemberSummary`, `AddProjectMemberRequest`, `canAccessProject` (enforcing `D-13`), and optional `visibility` on `Project` / `CreateProjectRequest` / `UpdateProjectRequest`
- [ ] API auto-adds the creator (and lead, if set) to `ProjectMember` when creating a `private` project, exposes `GET`/`POST`/`DELETE /api/workspaces/:slug/projects/:key/members` (Owner or project-member Admin only), and enforces `404` isolation on private projects, their tasks, comments, subtasks, dependencies, and attachments
- [ ] MSW mirrors `Project.visibility`, `ProjectMember` CRUD, and `404` private-project isolation with unit tests

## Test plan (added by /dev:implement-ticket)

## Result
