# T-35: Workspaces, members, invites, and membership guard

**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-34
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/common/workspace-member.guard.ts, apps/api/src/workspaces/workspaces.module.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/workspaces.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves workspace creation, home, invites, role changes, `409 last_owner`, Owner-only Owner grant, and non-member `404`
**Step:**
**Base:**
**Baseline:**

**What to build:** Real workspace, membership, and invite persistence in PostgreSQL along with a shared `WorkspaceMemberGuard` enforcing workspace membership (`404` for non-members) and role rules (`D-7`) across workspace endpoints.

- [ ] `Workspace`, `WorkspaceMember`, `WorkspaceInvite`, and `ProjectMember` Prisma models are migrated
- [ ] `POST/GET /api/workspaces`, `GET /api/workspaces/:slug`, and `/invites` create workspaces, assign `Owner` to creator, and manage invites
- [ ] `PATCH/DELETE /api/workspaces/:slug/members/:userId` enforces `D-7` (Owner/Admin only, Owner-only Owner grant/change, `409 last_owner`, members may leave)
- [ ] Non-members receive `404` on all workspace-scoped routes via `WorkspaceMemberGuard`

## Test plan (added by /dev:implement-ticket)

## Result
