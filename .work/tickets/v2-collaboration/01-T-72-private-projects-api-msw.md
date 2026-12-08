# T-72: Private projects, ProjectMember CRUD, and REST/MSW access isolation (D-13)

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.2
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/181
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/project.ts, packages/shared/src/project.test.ts, apps/api/src/projects/project-access.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/files/files.controller.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/test/projects.spec.ts, apps/api/test/tasks.spec.ts, apps/api/test/files.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/access.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/projects.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/projects.spec.ts test/tasks.spec.ts test/files.spec.ts`, `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/projects.test.ts src/mocks/handlers/tasks.test.ts`, `pnpm lint`, and `pnpm typecheck` pass.
**Step:** review
**Base:** 2dc15df
**Baseline:** green

**What to build:** Add `Project.visibility` (`'workspace' | 'private'`, default `'workspace'`), shared `canAccessProject` helper (`D-13`: only Workspace Owners have implicit access to `private` projects; Admins, Members, and Guests require an explicit `ProjectMember` row), project member CRUD (`GET`/`POST`/`DELETE /api/workspaces/:slug/projects/:key/members`), and `404` isolation for private projects across `ProjectsService`, `TasksService`, `FilesController`, and MSW.

- [x] Prisma schema adds `Project.visibility String @default("workspace")` and applies cleanly via `prisma db push`
- [x] Shared `packages/shared/src/project.ts` exports `ProjectVisibility`, `ProjectMemberSummary`, `AddProjectMemberRequest`, `canAccessProject` (enforcing `D-13`), and optional `visibility` on `Project` / `CreateProjectRequest` / `UpdateProjectRequest`
- [x] API auto-adds the creator (and lead, if set) to `ProjectMember` when creating a `private` project, exposes `GET`/`POST`/`DELETE /api/workspaces/:slug/projects/:key/members` (Owner or project-member Admin only), and enforces `404` isolation on private projects, their tasks, comments, subtasks, dependencies, and attachments
- [x] MSW mirrors `Project.visibility`, `ProjectMember` CRUD, and `404` private-project isolation with unit tests

## Test plan (added by /dev:implement-ticket)

- **Tier:** `full` (security-sensitive authorization boundary across Prisma, NestJS REST API, and MSW).
- **Shared unit tests (`packages/shared/src/project.test.ts`):**
  - `canAccessProject` matrix: `'workspace'` / `undefined` allows all roles; `'private'` allows `owner` implicitly, allows `admin`/`member`/`guest` only when `isProjectMember === true`, denies non-member `admin`/`member`/`guest` (`D-13`).
  - `Project`, `CreateProjectRequest`, `UpdateProjectRequest`, `ProjectMemberSummary`, `ProjectMemberList`, `AddProjectMemberRequest` validation.
- **API integration tests (`apps/api/test/projects.spec.ts`, `apps/api/test/tasks.spec.ts`, `apps/api/test/files.spec.ts`):**
  - Creating a `private` project auto-adds creator to `ProjectMember`; switching `workspace` -> `private` adds acting user & lead to `ProjectMember`.
  - `GET`/`POST`/`DELETE /api/workspaces/:slug/projects/:key/members`: Owner has implicit access; non-member Admin gets `404 project_not_found`; project-member Admin can list/add/remove; Member/Guest can `GET` if project member, `403` on `POST`/`DELETE`, `404` if not project member; non-workspace target user returns `400 invalid_member`; NUL-byte `userId` returns `404`.
  - `404` isolation across `listProjects`, `getProjectDetail`, `updateProject`, `deleteProject`, status CRUD, `listTasks`, `getTaskDetail`, `createTask`, `updateTask`, `bulkUpdate`, `deleteTask`, comments, watch/unwatch, cross-project dependencies & `blockedByCount`, and attachment `presign`/`confirm`/`delete`.
- **MSW unit tests (`apps/web/src/mocks/handlers/projects.test.ts`):**
  - Mirror private project creation, visibility toggle, `GET`/`POST`/`DELETE .../members`, and `404` isolation for non-member Admin/Member/Guest on projects, tasks, comments, attachments, and dependencies.

## Result

- **Goal & changes:** Added `Project.visibility` (`workspace` | `private`, default `workspace`) in Prisma (`db push` + `prisma generate`), shared `ProjectVisibility`/`ProjectMemberSummary`/`ProjectMemberList`/`AddProjectMemberRequest`/`canAccessProject` (`D-13`) in `packages/shared/src/project.ts`, reusable `accessibleProjectWhere`/`accessibleProjectSql` helpers in `apps/api/src/projects/project-access.ts`, ProjectMember CRUD (`GET`/`POST`/`DELETE .../projects/:key/members`), auto-membership on private create and `workspace` -> `private` transition, and `404` isolation across `ProjectsService`, `TasksService` (including cross-project dependencies and `blockedByCount`), `FilesController`, `WorkspacesService.getWorkspaceHome`, `WorkspaceToolsService`, and MSW (`db.ts`, `access.ts`, `projects.ts`, `tasks.ts`, `workspaces.ts`).
- **Proof:**
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate` -> schema synced, Prisma Client v6.19.2 generated.
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/projects.spec.ts test/tasks.spec.ts test/files.spec.ts` -> 3 files, 17 passed.
  - `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/projects.test.ts src/mocks/handlers/tasks.test.ts` -> 2 files, 23 passed.
  - `pnpm --filter @oxygen-pm/shared test` -> 9 files, 89 passed.
  - `pnpm lint && pnpm typecheck` -> 0 errors across all 3 packages.
- **Verdict:** `VERIFIED`
- **Decisions:** Enforced `D-13` (Owner implicit override only; Admin/Member/Guest require explicit `ProjectMember`).
- **Applied:** `implement-ticket` (Steps 0–4); `skip: review: coordinator runs review-code`; `skip: deliver: coordinator handles commit/PR/merge`.

