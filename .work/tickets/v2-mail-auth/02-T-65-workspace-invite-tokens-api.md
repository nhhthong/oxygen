# T-65: Workspace invite tokens, email delivery, and acceptance API

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.3
**Blocked by:** T-64
**Tracker:** https://github.com/nhhthong/oxygen/issues/163
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/workspace.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/src/workspaces/invites.controller.ts, apps/api/src/workspaces/workspaces.module.ts, apps/api/test/workspaces.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- workspaces.spec.ts`, and `pnpm --filter @oxygen-pm/web test -- workspaces.test.ts` pass, proving workspace invites generate hashed expiring tokens, send invite emails via `MailService`, preview via `GET /api/invites/:token`, and join the workspace atomically via `POST /api/invites/:token/accept` while clearing the pending invite.
**Step:** close
**Base:** f821bc1
**Baseline:** green (`@oxygen-pm/shared` 9/9 86 tests, `@oxygen-pm/api` 13/13 27 tests, `@oxygen-pm/web` 15/15 81 tests)

**What to build:** Upgrade `WorkspaceInvite` with hashed single-use expiring tokens (`tokenHash`, `expiresAt`, `invitedById`), send real invite emails containing `/invite/<token>` via `MailService` when Owners/Admins invite members, and add `GET /api/invites/:token` (public preview: workspace name, invited email, expired/valid status) and `POST /api/invites/:token/accept` (authenticated acceptance that adds the user as `member` inside a `Workspace FOR UPDATE` transaction and removes the invite), mirrored in MSW.

- [x] `WorkspaceInvite` stores SHA-256 `tokenHash`, `expiresAt` (7 days), and `invitedById` in Prisma schema (`prisma db push` clean); re-inviting an email rotates the token and extends expiry
- [x] `POST /api/workspaces/:slug/invites` sends an invite email via `MailService` containing the `/invite/<token>` URL for each invited email
- [x] `GET /api/invites/:token` returns workspace name, slug, and invited email (or `404 invite_not_found` / `410 invite_expired`), and `POST /api/invites/:token/accept` (authenticated) verifies the signed-in user's email matches the invite (`403 email_mismatch`), adds them as `member` (idempotent if already a member), and deletes the invite inside a `Workspace FOR UPDATE` transaction
- [x] MSW handlers mirror invite preview and acceptance with matching error codes and membership updates

## Test plan (added by /dev:implement-ticket)

Tier: full (auth/access control boundary, DB schema change, concurrent acceptance lock)
Seams:
- Shared Zod contracts (`InvitePreviewResponse`, `AcceptInviteResponse`) in `packages/shared/src/workspace.ts`
- HTTP API (`POST /api/workspaces/:slug/invites`, `GET /api/invites/:token`, `POST /api/invites/:token/accept`) with PostgreSQL + `MailService` spy in `apps/api/test/workspaces.spec.ts`
- MSW invite preview/acceptance handlers (`previewInvite`, `acceptInvite`, `workspaceHandlers`) in `apps/web/src/mocks/handlers/workspaces.test.ts`
Baseline: `pnpm --filter @oxygen-pm/shared test && DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test && pnpm --filter @oxygen-pm/web test`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Prisma schema push & client generation | build/schema | `prisma db push` & `prisma:generate` exit 0 | T-65 criterion 1 |
| Invite creates hashed 7d token, sends `/invite/<token>` via `MailService`, re-invite rotates token | integration | `apps/api/test/workspaces.spec.ts` | T-65 criteria 1–2, D-12 |
| `GET /api/invites/:token` preview, `404 invite_not_found` (unknown / `\0` / old rotated token), `410 invite_expired` | integration | `apps/api/test/workspaces.spec.ts` | T-65 criterion 3 |
| `POST /api/invites/:token/accept` enforces `401`, `403 email_mismatch`, joins as `member`, deletes invite (second accept `404`), preserves existing role if already a member, handles concurrent double-accept | integration | `apps/api/test/workspaces.spec.ts` | T-65 criterion 3 |
| MSW mirrors preview, accept, `404`, `410`, `401`, `403`, idempotent join, invite removal | unit | `apps/web/src/mocks/handlers/workspaces.test.ts` | T-65 criterion 4 |

Not applicable:
- Playwright E2E: UI for `/invite/[token]` is scoped to T-66.

## Result

- **Goal:** Upgrade workspace invites with hashed 7-day expiring tokens, email delivery via `MailService`, public preview (`GET /api/invites/:token`), and atomic authenticated acceptance (`POST /api/invites/:token/accept`), mirrored in MSW.
- **Changes:**
  - `apps/api/prisma/schema.prisma`: added nullable `tokenHash @unique`, `expiresAt`, `invitedById` on `WorkspaceInvite`.
  - `packages/shared/src/workspace.ts`: added `InvitePreviewResponse` and `AcceptInviteResponse`.
  - `apps/api/src/workspaces/workspaces.service.ts`, `workspaces.controller.ts`, `invites.controller.ts`, `workspaces.module.ts`: generated 32-byte `base64url` tokens stored as SHA-256 `tokenHash` with 7-day `expiresAt`, rotated on re-invite, emailed `${webBaseUrl}/invite/${token}` via `MailService`, added `InvitesController` (`GET /api/invites/:token`, `POST /api/invites/:token/accept` locking `Workspace FOR UPDATE` before re-reading invite, checking email match, upserting `WorkspaceMember` with `update: {}`, and deleting invite).
  - `apps/web/src/mocks/db.ts`, `apps/web/src/mocks/handlers/workspaces.ts`: added `MockInvite` (`token`, `expiresAt`, `invitedById`) with seeded `demo-invite-token` and `expired-invite-token`, token rotation on `POST /invites`, and `GET /api/invites/:token` + `POST /api/invites/:token/accept` handlers.
  - `apps/api/test/workspaces.spec.ts`, `apps/web/src/mocks/handlers/workspaces.test.ts`: added integration and MSW unit tests covering email delivery, preview, expiry, rotation, auth/email mismatch, idempotent role preservation, and concurrent double-accept.
- **Proof:**
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen pnpm --filter @oxygen-pm/api exec prisma db push --accept-data-loss && pnpm --filter @oxygen-pm/api prisma:generate` → exit 0 (`Your database is now in sync with your Prisma schema`, `Generated Prisma Client (v6.19.2)`)
  - `pnpm lint && pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` → exit 0 (0 errors)
  - `pnpm --filter @oxygen-pm/shared test` → `Test Files 9 passed (9)`, `Tests 86 passed (86)`
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` → `Test Files 13 passed (13)`, `Tests 28 passed (28)` (including `test/workspaces.spec.ts` 4/4)
  - `pnpm --filter @oxygen-pm/web test` → `Test Files 15 passed (15)`, `Tests 83 passed (83)` (including `src/mocks/handlers/workspaces.test.ts` 8/8)
- **Review (`review-code`, 4 axes):**
  - **Standards:** 0 critical; 1 warning (`@Optional()` on `MailService` kept to match `RealtimeGateway` pattern) & 1 nit noted.
  - **Spec:** 0 findings.
  - **Impact:** Level 4 proof passed (legacy NULL rows, 4-way concurrent accept `1x200+3x404`, existing Owner role preserved, able-to-fail confirmed); Door: two-way.
  - **Adversary (Security & Timing):** Found non-serializable race between `acceptInvite` and `inviteMembers` re-invite rotation (13/15 anomalies) — fixed by acquiring `Workspace FOR UPDATE` inside `inviteMembers`'s interactive `$transaction`; re-verified race probe (0/15 anomalies), Impact proof, API (28/28), lint, and typecheck green.
- **Verdict:** `VERIFIED`
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Security & Timing).
