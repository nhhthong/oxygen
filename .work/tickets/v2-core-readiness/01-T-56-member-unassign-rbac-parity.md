# T-56: Member removal task unassignment and Guest/MSW RBAC parity

**Type:** bug
**Parent:** v2-core-readiness
**Requirements:** R14.6
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/143
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/files/files.controller.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/chat.ts, apps/api/test/workspaces.spec.ts, apps/api/test/projects.spec.ts, apps/api/test/tasks.spec.ts, apps/api/test/files.spec.ts, apps/api/test/mcp.spec.ts, apps/web/src/mocks/handlers/workspaces.test.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/mocks/handlers/dashboard.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` pass, proving member removal clears `Task.assigneeId`, Guest writes return `403 forbidden` across API/MCP/MSW, and non-members receive `404 workspace_not_found` in MSW project/task/dashboard handlers.
**Step:** close
**Base:** 546e75e
**Baseline:** green (API 12/12 files, 17/17 tests; Web 14/14 files, 66/66 tests)

**What to build:** When a workspace member is removed or leaves, unassign all tasks in that workspace assigned to them atomically inside the removal transaction. Enforce Guest read-only restrictions consistently across project, task, comment, attachment, and MCP write endpoints (API and MSW), and add workspace membership checks (`404 workspace_not_found` for non-members) to MSW project, task, and dashboard handlers.

- [x] Removing a member or leaving a workspace clears `assigneeId` on all tasks in that workspace assigned to that user inside the existing locked transaction (both API and MSW)
- [x] Guests receive `403 forbidden` on project create, task create/update/bulk-update/comment, attachment upload/confirm, and MCP write tools, while retaining read access (`200`)
- [x] MSW project, task, and dashboard handlers reject non-members with `404 workspace_not_found` (matching the API) without breaking existing seeded E2E flows

## Test plan (added by /dev:implement-ticket)

Tier: full (severe: RBAC trust boundary and atomic task unassignment on member removal)
Seams:
- NestJS HTTP API + PostgreSQL/S3 (`apps/api/test/workspaces.spec.ts`, `projects.spec.ts`, `tasks.spec.ts`, `files.spec.ts`)
- MCP Streamable HTTP (`apps/api/test/mcp.spec.ts`)
- MSW HTTP handlers + Vitest (`apps/web/src/mocks/handlers/workspaces.test.ts`, `projects.test.ts`, `tasks.test.ts`, `dashboard.test.ts`)
- Playwright E2E regression (`pnpm --filter @oxygen-pm/web e2e`)
Baseline: `pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` at `546e75e`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Removing/leaving member clears `assigneeId` on workspace tasks only (leaves other workspaces untouched) | integration (API & MSW) | `apps/api/test/workspaces.spec.ts`, `apps/web/src/mocks/handlers/workspaces.test.ts` | R14.6 criterion 1 |
| Guest receives `403 forbidden` on project create, retains `200` on project list/detail | integration (API & MSW) | `apps/api/test/projects.spec.ts`, `apps/web/src/mocks/handlers/projects.test.ts` | R14.6 criterion 2 |
| Guest receives `403 forbidden` on task create/update/bulk-update/comment, retains `200` on task list/detail | integration (API & MSW) | `apps/api/test/tasks.spec.ts`, `apps/web/src/mocks/handlers/tasks.test.ts` | R14.6 criterion 2 |
| Guest receives `403 forbidden` on attachment presign and confirm | integration (API & MSW) | `apps/api/test/files.spec.ts`, `apps/web/src/mocks/handlers/tasks.test.ts` | R14.6 criterion 2 |
| Guest receives `forbidden` error on MCP write tools (`create_task`, `update_task`, `assign`, `comment`), retains read tools | integration (MCP) | `apps/api/test/mcp.spec.ts` | R14.6 criterion 2 |
| Non-members receive `404 workspace_not_found` on MSW project, task, and dashboard routes | integration (MSW) | `apps/web/src/mocks/handlers/projects.test.ts`, `tasks.test.ts`, `dashboard.test.ts` | R14.6 criterion 3 & `docs/DECISIONS.md` |
| Existing seeded E2E flows remain green | e2e regression | `pnpm --filter @oxygen-pm/web e2e` | R14.6 criterion 3 |

Not applicable:
- Performance/load tests: no latency/throughput target in R14.6.

## Result

- **Goal:** Clear task `assigneeId` atomically on workspace member removal/leave, enforce Guest read-only RBAC (`403 forbidden`) across API/MCP/MSW write paths, and enforce non-member `404 workspace_not_found` across MSW project/task/dashboard handlers (`R14.6`).
- **Changes:**
  - Added `WORKSPACE_WRITERS = ['owner', 'admin', 'member'] as const` in `packages/shared/src/workspace.ts`.
  - Updated `WorkspacesService.removeMember` (`apps/api/src/workspaces/workspaces.service.ts`) to run `tx.task.updateMany({where: {assigneeId: targetUserId, project: {workspaceId}}, data: {assigneeId: null}})` inside the existing `FOR UPDATE` locked transaction, and mirrored the unassignment in MSW `removeMember` (`apps/web/src/mocks/handlers/workspaces.ts`).
  - Added `@RequireWorkspaceRoles(...WORKSPACE_WRITERS)` to `ProjectsController.createProject`, `TasksController` (`createTask`, `bulkUpdate`, `updateTask`, `addComment`), and `FilesController` (`presign`, `confirm`).
  - Enforced `WORKSPACE_WRITERS` on write methods (`createTask`, `updateTask`, `assignTask`, `commentTask`) in `WorkspaceToolsService` (`apps/api/src/mcp/workspace-tools.service.ts`), while preserving read tools for Guests.
  - Updated MSW handlers (`projects.ts`, `tasks.ts`, `dashboard.ts`) to check `workspaceAccess` (with `WORKSPACE_WRITERS` on writes) while reading `await request.json()` before lookup.
- **Proof (VERIFIED):**
  - `pnpm lint`: 0 errors (2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm typecheck`: passed across `packages/shared`, `apps/api`, `apps/web`.
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test`: `12 passed (12)`, `18 passed (18)`.
  - `pnpm --filter @oxygen-pm/web test`: `14 passed (14)`, `69 passed (69)`.
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e`: `76 passed (4.1m)`.
- **Review (`review-code`, 4 axes):**
  - **Standards:** 0 hard violations, 3 nits.
  - **Spec:** 0 critical/warning; 1 nit (`chat.ts` MSW membership check — fixed).
  - **Impact:** Level 4 proof passed; Door: one-way (`removeMember` DB update).
  - **Adversary (Timing & Inputs):** Found and fixed (1) `TasksService.assertAssignee` concurrent `removeMember` vs `createTask`/`updateTask`/`bulkUpdate` race (added `Workspace FOR SHARE` lock before `Project`/`Task` locks — re-verified 40/40 iterations each with 0 ghost assignments), (2) MSW `GET /api/workspaces/:slug` and `chatHandlers` non-member/unauth gaps (switched to `workspaceAccess` — re-verified 3/3 MSW probes green).
- **Pre-existing failures:** None.
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Timing & Inputs).
