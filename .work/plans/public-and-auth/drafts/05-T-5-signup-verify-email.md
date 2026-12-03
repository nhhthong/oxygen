# T-5: Sign up with the verify-email screen

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.1, R5.3
**Blocked by:** T-4
**Status:** ready
**Tracker:** #8
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/app/signup/page.tsx, apps/web/src/components/auth/VerifyEmail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/signup.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: existing email → 409 → translated error; new email → 201 → verify-email screen names the address; "Resend email" → 202 → toast; "Continue" navigates to `/onboarding`; OAuth buttons send no request; zero console errors. Vitest: signup schema requires name, valid email, password ≥ 8.
**Step:**
**Base:**
**Baseline:**

**What to build:** A visitor creates an account on `/signup`, sees a "check your email" screen, and continues to onboarding.

- [ ] Reuses the `AuthSplit` layout from T-4
- [ ] Verify-email is a state of `/signup`, not a new route (route table has none)
- [ ] "Continue" stands in for the emailed link

## Test plan (added by /dev:implement-ticket)

## Result
