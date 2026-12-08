# Brief: `v2-core-readiness`

## Goal
Close Oxygen's Phase 1 production & core workflow gaps (`#140`, Phase 14 decided requirements): full project CRUD, customizable per-project workflow statuses, live realtime sync & `/mcp` proxy, clean member-removal unassignment & Guest/MSW RBAC parity, and cursor pagination + FK indexes + real-API Playwright E2E smoke.

## Requirements (from `.work/spec-index.md` & `#140`)
- **R14.1** (✅): Project edit (name, description, status, color, lead, start/end dates), archive, and delete (Owner/Admin).
- **R14.2** (✅): Custom per-project workflow statuses CRUD (create, rename, reorder, recategorize, delete with safe task reassignment).
- **R14.5** (✅): Realtime live sync in web (`useWorkspaceRealtime` wired into app shell, invalidating task/project queries) + `/socket.io` & `/mcp` proxy through Next.js.
- **R14.6** (✅): Removing a member (or leaving) unassigns their tasks; Guest read-only rules enforced consistently on API & MSW; workspace membership checks added to MSW project/task/dashboard handlers.
- **R14.7** (✅): Cursor-based pagination (`cursor`, `limit`, `nextCursor`) on task list endpoints + UI, PostgreSQL foreign-key indexes in Prisma schema, and a real-API Playwright E2E smoke suite (running web against live NestJS + PostgreSQL, no MSW).
- *(Excluded from this cut — waits on O-1)*: `R14.3` (Email invites), `R14.4` (Real password reset).

## Binding Decisions & Notes (`.work/notes.md` & `CLAUDE.md`)
- `D-4`: Task status is per-project `{id, name, category}`; open = category not done/canceled.
- `D-7`: Members: Owners & Admins manage members; only Owner grants/changes Owner; `409 last_owner`; non-member gets `404`.
- `D-11`: Delete task permissions: Owner/Admin any, Member own, Guest none; permanent.
- `N-7`: Next.js rewrite needs `proxyClientMaxBodySize: '26mb'` (already in `apps/web/next.config.ts`).
- `N-9`: Cloud Playwright runs with `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`.
- `N-10`: `ASK` — extend existing 3 seams (Zod + NestJS/PG integration, MSW + Vitest, Playwright E2E) + 1 new real-API Playwright smoke seam for `R14.7`.
- `CLAUDE.md` Rule table:
  - Lock `Task` rows (`FOR UPDATE OF t`) before concurrent mutations/deletes.
  - MSW handlers must `await request.json()` BEFORE `findTask()`/`findProject()` so concurrent deletes don't resurrect records.
  - `StorageService.delete` must propagate errors (never swallow).

## Code Map
- Shared schemas: `packages/shared/src/{project.ts, task.ts, workspace.ts, common.ts}`
- API (`apps/api/src/`):
  - `projects/`: `projects.controller.ts` (`POST`, `GET`, `GET :key`), `projects.service.ts` (uses `FOR UPDATE` on Workspace for create; `TaskStatus` table has `id, projectId, slug, name, category, position`).
  - `tasks/`: `tasks.controller.ts`, `tasks.service.ts` (has `deleteTask` with attachment storage cleanup & `FOR UPDATE OF t`).
  - `workspaces/`: `workspaces.service.ts` (`removeMember` deletes `WorkspaceMember`, `ProjectMember`, clears `Project.leadId`, evicts socket — does NOT clear `Task.assigneeId` yet).
  - `realtime/`: `realtime.gateway.ts` (emits `task:created`, `task:updated`, `task:commented`; does not emit `task:deleted` or `project:updated`/`project:deleted` yet).
  - `files/`: `storage.ts`, `local.storage.ts`, `s3.storage.ts`.
  - `prisma/schema.prisma`: `Task`, `TaskComment`, `TaskActivity`, `TaskAttachment`, `WorkspaceMember`, `Project`, `TaskStatus` (no explicit `@@index` on FKs except `Conversation`/`ChatMessage`).
- Web (`apps/web/`):
  - `next.config.ts`: rewrites `/api/:path*` and `/socket.io/:path*` (missing `/mcp` and `/mcp/:path*`).
  - `src/api/realtime.ts`: `useWorkspaceRealtime(slug)` exists (listens to `task:created`, `task:updated`, `task:commented`, invalidates `['workspaces', slug, 'tasks']`), never called by any component!
  - `src/components/shell/AppFrame.tsx`: workspace shell where `useWorkspaceRealtime` can be mounted.
  - `src/components/projects/ProjectHeader.tsx`: project header above list/board.
  - `src/mocks/handlers/{projects.ts, tasks.ts, dashboard.ts, members.ts}`: MSW handlers (project/task/dashboard don't check workspace membership yet).
- Tests:
  - `pnpm lint`, `pnpm typecheck`
  - `pnpm --filter @oxygen-pm/web test` (Vitest)
  - `pnpm --filter @oxygen-pm/api test` (Vitest + Supertest against Postgres)
  - `pnpm --filter @oxygen-pm/web e2e` (Playwright against MSW)

## Constraints
- Vertical tracer-bullet slices: each ticket crosses schema/API/MSW/UI/tests and is independently verifiable.
- PR size cap: ~400 changed lines (excluding lockfiles/generated files).
- Astryx design system (`@astryxdesign/core`), `next-intl` (`en` + `vi`), no Tailwind CSS, no raw `#hex`.
- Infrastructure table: `NestJS, PostgreSQL, Prisma`, `socket.io gateway`, `MCP server`, `File storage`, `GitHub Actions + Playwright` are already built.
