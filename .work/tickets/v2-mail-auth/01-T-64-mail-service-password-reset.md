# T-64: MailService (SMTP_URL + console fallback) and real password reset flow

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.4
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/162
**Status:** done
**New infrastructure:** MailService (`SMTP_URL` + console fallback; Mailpit for testing)
**Files:** packages/shared/src/auth.ts, apps/api/package.json, apps/api/src/mail/mail.module.ts, apps/api/src/mail/mail.service.ts, apps/api/src/auth/auth.ts, apps/api/src/auth/auth.service.ts, apps/api/src/auth/auth.controller.ts, apps/api/src/app.module.ts, apps/api/test/auth.spec.ts, apps/api/test/mail.spec.ts, apps/web/src/api/auth.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/handlers/auth.test.ts, apps/web/src/app/reset-password/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/forgot-password.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- mail.spec.ts auth.spec.ts`, `pnpm --filter @oxygen-pm/web test -- auth.test.ts`, and `pnpm --filter @oxygen-pm/web exec playwright test e2e/forgot-password.spec.ts` pass, proving `MailService` sends via `SMTP_URL` (verified against Mailpit or SMTP test server) with console fallback, and users can request and complete a real expiring-token password reset.
**Step:** close
**Base:** 473d192
**Baseline:** green (12 API files / 24 tests, 15 Web files / 79 tests)

**What to build:** Introduce a pluggable global `MailService` (`SMTP_URL` via `nodemailer`, falling back to structured console logging when `SMTP_URL` is unset, matching `D-12`) and wire Better Auth's real password-reset flow (`POST /api/auth/forgot-password` sending a reset link email, `POST /api/auth/reset-password` consuming the expiring token and updating the password) across API, MSW, and a new `/reset-password` web page (`en`/`vi`).

- [x] Global `MailService` sends emails via `SMTP_URL` when configured and logs cleanly to console when unset, with unit/integration proof (including real SMTP delivery verified against Mailpit / local SMTP)
- [x] `POST /api/auth/forgot-password` triggers real expiring token creation + email delivery via `MailService` (always answering `200` without leaking whether the email exists), and `POST /api/auth/reset-password` validates the token, updates the password, invalidates the token, and rejects expired/reused/invalid tokens (`400 invalid_token`)
- [x] MSW auth handlers mirror `/api/auth/forgot-password` and `/api/auth/reset-password` using shared Zod schemas
- [x] `/reset-password` page lets users set a new password from `?token=...`, surfaces invalid/expired token errors cleanly, and redirects to `/login` on success (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams:
- `MailService.send` (console fallback when `SMTP_URL` unset; real SMTP delivery over `SMTP_URL` to local Node SMTP sink / Mailpit)
- HTTP `/api/auth/forgot-password` & `/api/auth/reset-password` (NestJS + Better Auth + PostgreSQL)
- Shared Zod schemas (`ResetPasswordRequest`, `ResetPasswordResponse`) + MSW auth handlers (`apps/web/src/mocks/handlers/auth.ts`)
- Web UI `/forgot-password` and `/reset-password` (Playwright E2E, en/vi)
Baseline: `DATABASE_URL=... S3_ENDPOINT=... pnpm --filter @oxygen-pm/api test -- auth.spec.ts && pnpm --filter @oxygen-pm/web test -- auth.test.ts`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| `MailService` console fallback when `SMTP_URL` unset | unit | `apps/api/test/mail.spec.ts` | D-12 / T-64 criterion 1 |
| `MailService` delivers real email over `SMTP_URL` | integration | `apps/api/test/mail.spec.ts` (local SMTP server) | D-12 / T-64 criterion 1 |
| `forgot-password` sends real reset token, `reset-password` updates password, old fails / new succeeds, reuse returns `400 invalid_token`, unknown email still succeeds | integration | `apps/api/test/auth.spec.ts` | R14.4 / T-64 criterion 2 |
| MSW `reset-password` accepts valid token, updates password, rejects invalid/reused token with `400 invalid_token` | unit | `apps/web/src/mocks/handlers/auth.test.ts` | T-64 criterion 3 |
| `/forgot-password` and `/reset-password` valid reset + invalid/missing token error + `vi-VN` locale | e2e | `apps/web/e2e/forgot-password.spec.ts` | T-64 criterion 4 |

Not applicable:
- Performance/load tests: no latency target in R14.4.

## Result

- **Goal:** Add global `MailService` (`SMTP_URL` via `nodemailer` with console fallback per `D-12`) and real expiring-token password reset end-to-end across API, shared schemas, MSW, and `/reset-password` UI (`en`/`vi`).
- **Changes:**
  - `apps/api/src/mail/{mail.service.ts,mail.module.ts}`, `apps/api/src/app.module.ts`, `apps/api/test/mail.spec.ts`: global `MailService` using `nodemailer` when `SMTP_URL` is set and NestJS `Logger` console fallback when unset; tested with both console spy and local Node TCP SMTP sink.
  - `packages/shared/src/auth.ts`: added `Password`, `ResetPasswordRequest`, `ResetPasswordResponse`.
  - `apps/api/src/auth/{auth.ts,auth.service.ts,auth.controller.ts}`, `apps/api/test/auth.spec.ts`: wired Better Auth `emailAndPassword.sendResetPassword` to `MailService`, wired `POST /api/auth/forgot-password` to `requestPasswordReset` (keeping existing `202 {accepted: true}` contract without leaking account existence), and added `POST /api/auth/reset-password` (`200 {ok: true}` or `400 {code: 'invalid_token'}`).
  - `apps/web/src/{api/auth.ts,mocks/db.ts,mocks/handlers/auth.ts,mocks/handlers/auth.test.ts}`, `apps/web/src/app/reset-password/page.tsx`, `apps/web/messages/{en,vi}.json`, `apps/web/e2e/forgot-password.spec.ts`: mirrored reset-password in MSW, built `/reset-password` with Astryx components and `en`/`vi` i18n, and verified via Vitest + Playwright E2E.
- **Proof:**
  - `pnpm lint`: 0 errors (all 3 packages)
  - `pnpm typecheck`: 0 errors (all 3 packages)
  - `DATABASE_URL=... S3_ENDPOINT=... pnpm --filter @oxygen-pm/api test`: 13 files passed, 27 tests passed (including `mail.spec.ts` 2/2 and `auth.spec.ts` 4/4)
  - `pnpm --filter @oxygen-pm/web test`: 15 files passed, 81 tests passed (including `auth.test.ts` 4/4 and `messages.test.ts` 1/1)
  - `pnpm --filter @oxygen-pm/shared test`: 9 files passed, 86 tests passed
  - `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/forgot-password.spec.ts`: 6 passed (26.4s), 0 unexpected console errors
  - Verdict: `VERIFIED`
- **Review (`review-code`, 4 axes):**
  - **Standards:** 0 critical/warning; 1 nit noted.
  - **Spec:** 0 critical; 1 UX note (success confirmation card with Back to log in link kept) & 2 nits noted.
  - **Impact & Adversary (Security, Timing & Inputs):** Level 4 proof passed (expired token `400`, concurrent double-use `[200, 400]`, bystander unaffected); found & fixed (1) `revokeSessionsOnPasswordReset: true` in Better Auth so pre-reset sessions are revoked (`401`), (2) `SMTP_URL` `smtp:`/`smtps:` scheme validation in `MailService` constructor, and (3) `\r\n` sanitization in console-mode `MailService` logs; re-verified probes + Impact proof + API (27/27) + lint + typecheck green.
- **Decisions:** Kept `POST /api/auth/forgot-password` on existing `202 {accepted: true}` (`ForgotPasswordResponse`) to preserve existing shared contract and `resend-verification` compatibility; added `POST /api/auth/reset-password` returning `200 {ok: true}` (`ResetPasswordResponse`) and `400 {code: 'invalid_token'}`.
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Security & Inputs).
