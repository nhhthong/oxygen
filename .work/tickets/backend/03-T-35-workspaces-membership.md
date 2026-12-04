# T-35: Workspaces, members, invites, and membership guard

**Tracker:** https://github.com/nhhthong/oxygen/issues/85
**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-34 (#84)
**Status:** in-review
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/auth/auth.module.ts, apps/api/src/auth/auth.service.ts, apps/api/src/app.module.ts, apps/api/src/common/workspace-member.guard.ts, apps/api/src/workspaces/workspaces.module.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/workspaces.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves workspace creation, home, invites, role changes, `409 last_owner`, Owner-only Owner grant, and non-member `404`
**Step:** deliver
**Base:** 77b71ee
**Baseline:** green

**What to build:** Real workspace, membership, and invite persistence in PostgreSQL along with a shared `WorkspaceMemberGuard` enforcing workspace membership (`404` for non-members) and role rules (`D-7`) across workspace endpoints.

- [x] `Workspace`, `WorkspaceMember`, `WorkspaceInvite`, and `ProjectMember` Prisma models are migrated
- [x] `POST/GET /api/workspaces`, `GET /api/workspaces/:slug`, and `/invites` create workspaces, assign `Owner` to creator, and manage invites
- [x] `PATCH/DELETE /api/workspaces/:slug/members/:userId` enforces `D-7` (Owner/Admin only, Owner-only Owner grant/change, `409 last_owner`, members may leave)
- [x] Non-members receive `404` on all workspace-scoped routes via `WorkspaceMemberGuard`

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `/api/workspaces`, `/api/workspaces/:slug`, `/api/workspaces/:slug/members`, `/api/workspaces/:slug/members/:userId`, `/api/workspaces/:slug/invites`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `77b71ee`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Workspace creation, GS sample project, duplicate 409 | integration | `workspaces.spec.ts` | `mocks/handlers/workspaces.ts` |
| Non-member `404` across all workspace routes | integration | `workspaces.spec.ts` | `D-7`, `spec-index.md` |
| `D-7` role enforcement, `409 last_owner`, concurrent demotion | integration | `workspaces.spec.ts` | `D-7`, `workspaces.ts` |
| Invites create & list | integration | `workspaces.spec.ts` | `packages/shared/src/invite.ts` |

## Result

- **Goal & change:** Added `Workspace`, `WorkspaceMember`, `WorkspaceInvite`, `Project`, `ProjectMember` to Prisma schema; populated `session.workspaces` in `AuthService`; implemented `WorkspaceMemberGuard` (`404` non-member, `403` role check) and `WorkspacesModule`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 3 passed (3), Tests 7 passed (7)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed Adversary TOCTOU finding (`SELECT ... FOR UPDATE` on `Workspace` + re-reading `actorRole` inside `$transaction` so concurrent `last_owner` demotion/removal cannot leave 0 owners), deduplicated member mutation logic, cleared `Project.leadId` on member removal, and removed redundant slug pre-check.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
