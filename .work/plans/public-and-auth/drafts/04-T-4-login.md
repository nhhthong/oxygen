# T-4: Log in with login-split against MSW

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.1
**Blocked by:** T-3
**Status:** ready
**Tracker:** #7
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/db.ts, apps/web/src/components/auth/AuthSplit.tsx, apps/web/src/app/login/page.tsx, apps/web/public/auth/cover.png, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/login.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: wrong password → 401 → translated error, stays on `/login`; empty fields → no request; seeded credentials → 200 → client-side navigation to `/acme/home`; GitHub and Google buttons send no request; links to `/forgot-password` and `/signup`; Vietnamese labels in a vi context; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** A user logs in with email and password on `/login` (Astryx `login-split`) and lands on their workspace home. GitHub and Google buttons are shown but do nothing yet.

- [ ] Login and Session schemas in `packages/shared`
- [ ] Session held in MSW memory; a full reload logs out (accepted for phase 1)
- [ ] Template images replaced by committed images

## Test plan (added by /dev:implement-ticket)

## Result
