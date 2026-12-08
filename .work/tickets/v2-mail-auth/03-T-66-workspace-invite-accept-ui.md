# T-66: Workspace invite acceptance web page and auth redirect flow

**Type:** feature
**Parent:** v2-mail-auth
**Requirements:** R14.3
**Blocked by:** T-65
**Tracker:** https://github.com/nhhthong/oxygen/issues/164
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/api/workspaces.ts, apps/web/src/app/invite/[token]/page.tsx, apps/web/src/app/login/page.tsx, apps/web/src/app/signup/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/invite.spec.ts
**Proof:** `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test`, and `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/invite.spec.ts` pass, proving invited users can preview an invite, sign in or sign up with return redirect to `/invite/[token]`, accept, and land in the workspace with zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Build the `/invite/[token]` web page using `@astryxdesign/core` components (`en`/`vi` i18n) that previews the invitation, prompts unauthenticated visitors to sign in or sign up (preserving `?next=/invite/[token]` across `/login` and `/signup` safely for same-origin relative paths only), lets signed-in matching users accept and navigate straight into `/[ws]/home`, and renders clear states for invalid, expired, or email-mismatched invites.

- [ ] `/invite/[token]` loads invite preview, renders workspace name and invited email, and handles `404` (invalid) and `410` (expired) cleanly
- [ ] Unauthenticated users see Sign in / Sign up CTAs that carry a safe relative `?next=/invite/[token]` parameter, and `/login` & `/signup` redirect back to safe relative `next` paths (rejecting external URLs / open redirects)
- [ ] Signed-in users with matching email can click Accept, join the workspace, and land on `/[ws]/home`; signed-in users with a different email see a clear mismatch banner (`en`/`vi` parity)
- [ ] Playwright `e2e/invite.spec.ts` verifies the full invite preview → auth redirect → accept → workspace entry flow and error states with zero console errors

## Test plan (added by /dev:implement-ticket)

## Result
