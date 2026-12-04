# T-31: Profile settings

**Type:** feature
**Parent:** settings
**Requirements:** R10.2
**Blocked by:** T-28
**Status:** ready
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/67
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/handlers/auth.test.ts, apps/web/src/api/auth.ts, apps/web/src/app/[ws]/settings/profile/page.tsx, apps/web/src/components/settings/ProfileForm.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts
**Proof:** Vitest: updating the profile trims the name and rejects a blank one. Playwright: change the name to "Ada King"; the avatar menu shows it; reload restores the seed name; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Users change their display name; the email shows read-only.

- [ ] The session refetches so the shell shows the new name

## Test plan (added by /dev:implement-ticket)

## Result
