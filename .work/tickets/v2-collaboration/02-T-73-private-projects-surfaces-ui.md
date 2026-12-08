# T-73: Private project isolation across Dashboard, MCP, Chat, Realtime, and Web UI (D-13)

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.2
**Blocked by:** T-72
**Tracker:** https://github.com/nhhthong/oxygen/issues/182
**Status:** done
**New infrastructure:** none
**Files:** apps/api/src/dashboard/dashboard.controller.ts, apps/api/src/dashboard/dashboard.service.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/projects/projects.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/dashboard.spec.ts, apps/api/test/mcp.spec.ts, apps/api/test/realtime.spec.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/NewProjectDialog.tsx, apps/web/src/components/projects/EditProjectDialog.tsx, apps/web/src/components/projects/ProjectHeader.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- dashboard.spec.ts mcp.spec.ts realtime.spec.ts` and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/projects.spec.ts` pass, proving private projects never leak through Dashboard stats, MCP/AI tools, or Socket.IO broadcasts, and Owners/Admins can configure project visibility and members in the Web UI.
**Step:** close
**Base:** feat/epic-v2-collaboration
**Baseline:** 13c437e

**What to build:** Enforce `D-13` private-project access filtering in `DashboardService`, `WorkspaceToolsService` (MCP & AI Chat), and `RealtimeGateway` (private-project events emit only to authorized user/project rooms instead of the workspace broadcast room), and wire visibility + project-member management into `NewProjectDialog` and `EditProjectDialog` (`en`/`vi`).

- [x] `DashboardService` filters all stats, charts, workload, and recent activity to projects accessible by the requesting user (`D-13`)
- [x] `WorkspaceToolsService` (used by both MCP and AI Assistant) filters `list_projects`/`list_tasks`/`get_task` and blocks mutations on inaccessible private projects with `404`/not-found errors
- [x] `RealtimeGateway` joins authenticated sockets to `user:<userId>` rooms and emits private-project task/project events only to authorized project members & workspace owners (never leaking to non-members in the workspace room)
- [x] `NewProjectDialog` and `EditProjectDialog` allow setting `workspace`/`private` visibility and adding/removing project members (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)
1. **API Dashboard (`test/dashboard.spec.ts`)**: Verify Workspace Owner and explicit `ProjectMember` see private project stats/byStatus/projects/workload/activity, while non-member Admin and Member do not.
2. **API MCP (`test/mcp.spec.ts`)**: Verify all 8 MCP tools (`list_projects`, `list_tasks`, `search`, `get_task`, `create_task`, `update_task`, `assign`, `comment`) enforce D-13 for Owner, explicit `ProjectMember`, and non-member Admin/Member.
3. **API Realtime (`test/realtime.spec.ts`)**: Verify Socket.IO emits private-project `project:created`/`project:updated`/`project:deleted`/`task:created`/`task:updated`/`task:commented`/`task:deleted` only to Owner + `ProjectMember` (never to non-member Admin/Member in the same workspace), while `workspace`-visibility events still broadcast to all workspace members.
4. **Web Unit & i18n (`messages.test.ts`, `projects.test.ts`)**: Verify `en`/`vi` i18n parity and MSW project handlers.
5. **Playwright E2E (`e2e/projects.spec.ts`)**: Verify creating a private project, seeing the Private badge, adding and removing a project member in `EditProjectDialog`, and toggling visibility back to Workspace.
6. **Static checks**: `pnpm lint`, `pnpm --filter @oxygen-pm/web exec next typegen`, `pnpm typecheck`.

## Result
- `DATABASE_URL=... S3_ENDPOINT=... pnpm --filter @oxygen-pm/api exec vitest run test/dashboard.spec.ts test/mcp.spec.ts test/realtime.spec.ts test/projects.spec.ts`: **4 files, 13 tests passed**.
- `pnpm --filter @oxygen-pm/web exec vitest run src/i18n/messages.test.ts src/mocks/handlers/projects.test.ts`: **2 files, 12 tests passed**.
- `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/projects.spec.ts`: **4/4 passed**.
- `pnpm lint && pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck`: **0 errors**.
