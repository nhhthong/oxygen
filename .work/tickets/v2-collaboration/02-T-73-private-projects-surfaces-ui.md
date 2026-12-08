# T-73: Private project isolation across Dashboard, MCP, Chat, Realtime, and Web UI (D-13)

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.2
**Blocked by:** T-72
**Tracker:** https://github.com/nhhthong/oxygen/issues/182
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/src/dashboard/dashboard.service.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/projects/projects.service.ts, apps/api/test/dashboard.spec.ts, apps/api/test/mcp.spec.ts, apps/api/test/realtime.spec.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/NewProjectDialog.tsx, apps/web/src/components/projects/ProjectSettingsDialog.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- dashboard.spec.ts mcp.spec.ts realtime.spec.ts` and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/projects.spec.ts` pass, proving private projects never leak through Dashboard stats, MCP/AI tools, or Socket.IO broadcasts, and Owners/Admins can configure project visibility and members in the Web UI.
**Step:**
**Base:**
**Baseline:**

**What to build:** Enforce `D-13` private-project access filtering in `DashboardService`, `WorkspaceToolsService` (MCP & AI Chat), and `RealtimeGateway` (private-project events emit only to authorized user/project rooms instead of the workspace broadcast room), and wire visibility + project-member management into `NewProjectDialog` and `ProjectSettingsDialog` (`en`/`vi`).

- [ ] `DashboardService` filters all stats, charts, workload, and recent activity to projects accessible by the requesting user (`D-13`)
- [ ] `WorkspaceToolsService` (used by both MCP and AI Assistant) filters `list_projects`/`list_tasks`/`get_task` and blocks mutations on inaccessible private projects with `404`/not-found errors
- [ ] `RealtimeGateway` joins authenticated sockets to `user:<userId>` rooms and emits private-project task/project events only to authorized project members & workspace owners (never leaking to non-members in the workspace room)
- [ ] `NewProjectDialog` and `ProjectSettingsDialog` allow setting `workspace`/`private` visibility and adding/removing project members (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
