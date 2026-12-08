# T-66: Workspace invite acceptance web page and auth redirect flow

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.3
**Blocked by:** T-65
**Tracker:** https://github.com/nhhthong/oxygen/issues/164
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/lib/safeNext.ts, apps/web/src/lib/safeNext.test.ts, apps/web/src/api/auth.ts, apps/web/src/api/workspaces.ts, apps/web/src/app/invite/[token]/page.tsx, apps/web/src/app/login/page.tsx, apps/web/src/app/signup/page.tsx, apps/web/src/components/auth/VerifyEmail.tsx, apps/web/src/components/auth/OAuthReturn.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/invite.spec.ts
**Proof:** `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test`, and `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/invite.spec.ts` pass, proving invited users can preview an invite, sign in or sign up with return redirect to `/invite/[token]`, accept, and land in the workspace with zero console errors.
**Step:** close
**Base:** a322cd7
**Baseline:** green (`pnpm --filter @oxygen-pm/web test`: 15 files, 83 tests passed)

**What to build:** Build the `/invite/[token]` web page using `@astryxdesign/core` components (`en`/`vi` i18n) that previews the invitation, prompts unauthenticated visitors to sign in or sign up (preserving `?next=/invite/[token]` across `/login` and `/signup` safely for same-origin relative paths only), lets signed-in matching users accept and navigate straight into `/[ws]/home`, and renders clear states for invalid, expired, or email-mismatched invites.

- [x] `/invite/[token]` loads invite preview, renders workspace name and invited email, and handles `404` (invalid) and `410` (expired) cleanly
- [x] Unauthenticated users see Sign in / Sign up CTAs that carry a safe relative `?next=/invite/[token]` parameter, and `/login` & `/signup` redirect back to safe relative `next` paths (rejecting external URLs / open redirects)
- [x] Signed-in users with matching email can click Accept, join the workspace, and land on `/[ws]/home`; signed-in users with a different email see a clear mismatch banner (`en`/`vi` parity)
- [x] Playwright `e2e/invite.spec.ts` verifies the full invite preview → auth redirect → accept → workspace entry flow and error states with zero console errors

## Test plan (added by /dev:implement-ticket)

Tier: full (auth redirect boundary — open-redirect rejection + invite acceptance UI)
Seams:
- `safeNextPath(raw)` helper (`apps/web/src/lib/safeNext.ts`)
- `en.json` / `vi.json` i18n key parity (`apps/web/src/i18n/messages.test.ts`)
- `/invite/[token]`, `/login`, `/signup` browser flows via Playwright against MSW (`apps/web/e2e/invite.spec.ts`, `e2e/login.spec.ts`, `e2e/signup.spec.ts`)
Baseline: `pnpm --filter @oxygen-pm/web test` at `a322cd7` (green: 15 files, 83 tests)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| `safeNextPath` accepts relative same-origin paths and rejects `https://`, `//`, `/\`, `javascript:`, and control chars | unit | `apps/web/src/lib/safeNext.test.ts` | Ticket T-66 criterion 2 / R14.3 |
| `Invite` i18n keys match across `en.json` and `vi.json` | unit | `apps/web/src/i18n/messages.test.ts` | Repo i18n parity rule |
| `/invite/[token]` invalid (`404`) and expired (`410`) states render cleanly | e2e | `apps/web/e2e/invite.spec.ts` | Ticket T-66 criterion 1, MSW `expired-invite-token` |
| Unauthenticated `/invite/demo-invite-token` → Sign in / Sign up with `?next=` → return → Accept → `/acme/home` | e2e | `apps/web/e2e/invite.spec.ts` | Ticket T-66 criteria 2–4, MSW `demo-invite-token` (`invited@oxygen.dev`) |
| Signed-in mismatched user sees mismatch banner and can switch account | e2e | `apps/web/e2e/invite.spec.ts` | Ticket T-66 criterion 3, seeded `u_ada` |
| Open-redirect `?next=https://evil.com` and `?next=//evil.com` ignored on `/login` | e2e | `apps/web/e2e/invite.spec.ts` | Ticket T-66 criterion 2 |
| Existing login and signup flows remain unbroken | e2e | `e2e/login.spec.ts`, `e2e/signup.spec.ts` | Existing specs |

Not applicable:
- Backend API integration tests: already covered by T-65 (`apps/api/test/invites.e2e-spec.ts`).

## Result

- **Goal:** Let invited users preview a workspace invitation at `/invite/[token]`, authenticate with safe `?next=` return redirects, and accept into `/[ws]/home`.
- **Changes:**
  - Added `safeNextPath` (`apps/web/src/lib/safeNext.ts`) with unit tests (`safeNext.test.ts`) restricting `?next=` to relative same-origin paths.
  - Added `useInvitePreview` (`GET /api/invites/:token`, `retry: false`) and `useAcceptInvite` (`POST /api/invites/:token/accept`, invalidating `['session']` and `['workspaces']`) in `apps/web/src/api/workspaces.ts`, and synced the `['session']` cache in `useLogin`, `useSignup`, and `useLogout` (`apps/web/src/api/auth.ts`).
  - Wired safe `?next=` redirects and cross-link preservation in `/login`, `/signup`, `VerifyEmail`, and `OAuthReturn` (wrapped in `<Suspense>`).
  - Built `/invite/[token]` (`apps/web/src/app/invite/[token]/page.tsx`) using `@astryxdesign/core` components with loading, `404` invalid, `410` expired, unauthenticated, matching-user accept, and mismatched-user warning + switch-account states, plus `en`/`vi` `Invite` translations.
  - Added Playwright E2E coverage in `apps/web/e2e/invite.spec.ts`.
- **Proof:**
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm lint && pnpm typecheck` → exit 0 (`apps/web lint`: 0 errors, 2 pre-existing warnings in `mocks/handlers/tokens.ts`; all 3 packages typechecked cleanly).
  - `pnpm --filter @oxygen-pm/web test` → exit 0 (`16 passed (16)`, `87 passed (87)`, including `safeNext.test.ts` and `messages.test.ts`).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/invite.spec.ts e2e/login.spec.ts e2e/signup.spec.ts e2e/onboarding.spec.ts e2e/journey.spec.ts` → exit 0 (`25 passed (57.1s)`, zero unexpected console errors).
- **Review (`review-code`, 2 axes):**
  - **Standards:** Caught no-op `queryClient.setQueryData(['session'], undefined)` in `useLogout` — fixed with `queryClient.removeQueries({queryKey: ['session']})` and `queryClient.removeQueries({queryKey: ['workspaces']})`; 1 warning on `OAuthReturn` noted.
  - **Spec:** 0 critical/warning; 1 nit noted.
- **Verdict:** VERIFIED
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec).
