# T-64: MailService (SMTP_URL + console fallback) and real password reset flow

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.4
**Blocked by:** None (can start immediately)
**Tracker:** https://github.com/nhhthong/oxygen/issues/162
**Status:** ready
**New infrastructure:** MailService (`SMTP_URL` + console fallback; Mailpit for testing)
**Files:** packages/shared/src/auth.ts, apps/api/package.json, apps/api/src/mail/mail.module.ts, apps/api/src/mail/mail.service.ts, apps/api/src/auth/auth.service.ts, apps/api/src/auth/auth.controller.ts, apps/api/src/app.module.ts, apps/api/test/auth.spec.ts, apps/api/test/mail.spec.ts, apps/web/src/api/auth.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/handlers/auth.test.ts, apps/web/src/app/forgot-password/page.tsx, apps/web/src/app/reset-password/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/forgot-password.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- mail.spec.ts auth.spec.ts`, `pnpm --filter @oxygen-pm/web test -- auth.test.ts`, and `pnpm --filter @oxygen-pm/web exec playwright test e2e/forgot-password.spec.ts` pass, proving `MailService` sends via `SMTP_URL` (verified against Mailpit or SMTP test server) with console fallback, and users can request and complete a real expiring-token password reset.
**Step:**
**Base:**
**Baseline:**

**What to build:** Introduce a pluggable global `MailService` (`SMTP_URL` via `nodemailer`, falling back to structured console logging when `SMTP_URL` is unset, matching `D-12`) and wire Better Auth's real password-reset flow (`POST /api/auth/forgot-password` sending a reset link email, `POST /api/auth/reset-password` consuming the expiring token and updating the password) across API, MSW, and a new `/reset-password` web page (`en`/`vi`).

- [ ] Global `MailService` sends emails via `SMTP_URL` when configured and logs cleanly to console when unset, with unit/integration proof (including real SMTP delivery verified against Mailpit / local SMTP)
- [ ] `POST /api/auth/forgot-password` triggers real expiring token creation + email delivery via `MailService` (always answering `200` without leaking whether the email exists), and `POST /api/auth/reset-password` validates the token, updates the password, invalidates the token, and rejects expired/reused/invalid tokens (`400 invalid_token`)
- [ ] MSW auth handlers mirror `/api/auth/forgot-password` and `/api/auth/reset-password` using shared Zod schemas
- [ ] `/reset-password` page lets users set a new password from `?token=...`, surfaces invalid/expired token errors cleanly, and redirects to `/login` on success (`en`/`vi` i18n, Astryx components, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
