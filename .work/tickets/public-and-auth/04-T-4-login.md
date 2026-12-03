# T-4: Log in with login-split against MSW

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.1
**Blocked by:** T-3
**Status:** in-review
**Tracker:** #7
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/db.ts, apps/web/src/components/auth/AuthSplit.tsx, apps/web/src/app/login/page.tsx, apps/web/public/auth/cover.svg, apps/web/src/components/auth/OAuthButtons.tsx, apps/web/src/api/auth.ts, packages/shared/src/session.ts, packages/shared/src/workspace.ts, packages/shared/src/index.ts, apps/web/e2e/fixtures.ts, apps/web/e2e/home.spec.ts, apps/web/e2e/forgot-password.spec.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/login.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright: wrong password → 401 → translated error, stays on `/login`; empty fields → no request; seeded credentials → 200 → client-side navigation to `/acme/home`; GitHub and Google buttons send no request; links to `/forgot-password` and `/signup`; Vietnamese labels in a vi context; zero console errors.
**Step:** deliver
**Base:** f1928ab
**Baseline:** green

**What to build:** A user logs in with email and password on `/login` (Astryx `login-split`) and lands on their workspace home. GitHub and Google buttons are shown but do nothing yet.

- [x] Login and Session schemas in `packages/shared`
- [x] Session held in MSW memory; a full reload logs out (accepted for phase 1)
- [x] Template images replaced by a committed image (`public/auth/cover.svg`)

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Vitest: `LoginRequest` rejects an empty password.
- Playwright `e2e/login.spec.ts`: wrong password → 401 → translated banner, URL stays `/login`; empty fields → field errors, no request; seeded credentials → `/acme/home` shows "Acme"; GitHub/Google → toast, no `/api` request; links to `/forgot-password` and `/signup`; vi labels.

## Result

Goal: a user logs in on `/login` and lands on their workspace home.
Changed: shared `LoginRequest`, `SessionUser`, `WorkspaceMembership`, `Session`; mock `POST /api/auth/login` (401 `invalid_credentials`, session kept in MSW memory); `AuthSplit` layout and `OAuthButtons` from the Astryx `login-split` template with a committed cover SVG; `/login` page.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; Playwright 14 passed; screenshot at 1280 px checked. Verdict: VERIFIED.
Decisions:
- ASK: OAuth buttons "do nothing"? -> a toast says sign-in arrives with the backend; no request (test asserts none).
- ASK: login with no workspace? -> go to `/onboarding`.
- `allowedConsoleError` became one RegExp: Playwright reads a two-item array option as `[value, fixtureOptions]`.
- Removed T-2's `/login` 404 allowance; `/signup` prefetch 404 allowed in the login spec until T-5.
Applied: test-plan (tier light), self-review of the diff.
skip: review-code: tier light.
