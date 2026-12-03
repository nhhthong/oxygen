# T-5: Sign up with the verify-email screen

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.1, R5.3
**Blocked by:** T-4
**Status:** in-review
**Tracker:** #8
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/api/auth.ts, apps/web/e2e/login.spec.ts, apps/web/src/app/signup/page.tsx, apps/web/src/components/auth/VerifyEmail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/signup.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: existing email → 409 → translated error; new email → 201 → verify-email screen names the address; "Resend email" → 202 → toast; "Continue" navigates to `/onboarding`; OAuth buttons send no request; zero console errors. Vitest: signup schema requires name, valid email, password ≥ 8.
**Step:** deliver
**Base:** d334958
**Baseline:** green

**What to build:** A visitor creates an account on `/signup`, sees a "check your email" screen, and continues to onboarding.

- [x] Reuses the `AuthSplit` layout from T-4
- [x] Verify-email is a state of `/signup`, not a new route (route table has none)
- [x] "Continue" stands in for the emailed link

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Vitest: `SignupRequest` requires name, valid email, password ≥ 8 (rule from the ticket).
- Playwright `e2e/signup.spec.ts`: existing email → 409 → "already exists"; invalid fields → errors, no request; new email → 201 → verify screen names the address → resend 202 → toast → Continue → `/onboarding`; link to `/login`; vi labels.

## Result

Goal: a visitor creates an account, sees "check your email", and continues to onboarding.
Changed: shared `SignupRequest`, `ResendVerificationRequest`; mock `POST /api/auth/signup` (201/409) and `POST /api/auth/resend-verification` (202); `/signup` on `AuthSplit` with `OAuthButtons`; `VerifyEmail` state.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; shared Vitest 39, Playwright 19 passed. Verdict: VERIFIED.
Decisions:
- Verify-email is a state of `/signup` (route table has no `/verify-email`); "Continue" stands in for the emailed link.
- Removed T-4's `/signup` 404 allowance; the Continue step allows the `/onboarding` 404 until T-6.
Applied: test-plan (tier light), self-review of the diff.
skip: review-code: tier light.
