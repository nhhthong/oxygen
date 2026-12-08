# T-56: Member removal task unassignment and Guest/MSW RBAC parity

**Type:** bug
**Parent:** v2-core-readiness
**Requirements:** R14.6
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/143
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/files/files.controller.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/api/test/workspaces.spec.ts, apps/api/test/projects.spec.ts, apps/api/test/tasks.spec.ts, apps/api/test/files.spec.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/src/mocks/handlers/dashboard.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` pass, proving member removal clears `Task.assigneeId`, Guest writes return `403 forbidden` across API/MCP/MSW, and non-members receive `404 workspace_not_found` in MSW project/task/dashboard handlers.
**Step:**
**Base:**
**Baseline:**

**What to build:** When a workspace member is removed or leaves, unassign all tasks in that workspace assigned to them atomically inside the removal transaction. Enforce Guest read-only restrictions consistently across project, task, comment, attachment, and MCP write endpoints (API and MSW), and add workspace membership checks (`404 workspace_not_found` for non-members) to MSW project, task, and dashboard handlers.

- [ ] Removing a member or leaving a workspace clears `assigneeId` on all tasks in that workspace assigned to that user inside the existing locked transaction (both API and MSW)
- [ ] Guests receive `403 forbidden` on project create, task create/update/bulk-update/comment, attachment upload/confirm, and MCP write tools, while retaining read access (`200`)
- [ ] MSW project, task, and dashboard handlers reject non-members with `404 workspace_not_found` (matching the API) without breaking existing seeded E2E flows

## Test plan (added by /dev:implement-ticket)

## Result
