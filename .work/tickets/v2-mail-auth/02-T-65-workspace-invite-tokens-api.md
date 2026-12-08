# T-65: Workspace invite tokens, email delivery, and acceptance API

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.3
**Blocked by:** T-64
**Tracker:** https://github.com/nhhthong/oxygen/issues/163
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/workspace.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/workspaces/invites.controller.ts, apps/api/src/workspaces/workspaces.module.ts, apps/api/test/workspaces.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- workspaces.spec.ts`, and `pnpm --filter @oxygen-pm/web test -- workspaces.test.ts` pass, proving workspace invites generate hashed expiring tokens, send invite emails via `MailService`, preview via `GET /api/invites/:token`, and join the workspace atomically via `POST /api/invites/:token/accept` while clearing the pending invite.
**Step:**
**Base:**
**Baseline:**

**What to build:** Upgrade `WorkspaceInvite` with hashed single-use expiring tokens (`tokenHash`, `expiresAt`, `invitedById`), send real invite emails containing `/invite/<token>` via `MailService` when Owners/Admins invite members, and add `GET /api/invites/:token` (public preview: workspace name, invited email, expired/valid status) and `POST /api/invites/:token/accept` (authenticated acceptance that adds the user as `member` inside a `Workspace FOR UPDATE` transaction and removes the invite), mirrored in MSW.

- [ ] `WorkspaceInvite` stores SHA-256 `tokenHash`, `expiresAt` (7 days), and `invitedById` in Prisma schema (`prisma db push` clean); re-inviting an email rotates the token and extends expiry
- [ ] `POST /api/workspaces/:slug/invites` sends an invite email via `MailService` containing the `/invite/<token>` URL for each invited email
- [ ] `GET /api/invites/:token` returns workspace name, slug, and invited email (or `404 invite_not_found` / `410 invite_expired`), and `POST /api/invites/:token/accept` (authenticated) verifies the signed-in user's email matches the invite (`403 email_mismatch`), adds them as `member` (idempotent if already a member), and deletes the invite inside a `Workspace FOR UPDATE` transaction
- [ ] MSW handlers mirror invite preview and acceptance with matching error codes and membership updates

## Test plan (added by /dev:implement-ticket)

## Result
