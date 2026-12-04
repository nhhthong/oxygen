# T-31: Profile settings

**Type:** feature
**Parent:** settings
**Requirements:** R10.2
**Blocked by:** T-28
**Status:** in-review
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/67
**New infrastructure:** none
**Files:** packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/handlers/auth.test.ts, apps/web/src/api/auth.ts, apps/web/src/app/[ws]/settings/profile/page.tsx, apps/web/src/components/settings/ProfileForm.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/e2e/shell.spec.ts, apps/web/src/components/settings/sections.ts, apps/web/src/components/shell/UserMenu.tsx, apps/web/src/components/shell/AppFrame.tsx
**Proof:** Vitest: updating the profile trims the name and rejects a blank one. Playwright: change the name to "Ada King"; the avatar menu shows it; reload restores the seed name; zero console errors.
**Step:** close
**Base:** bdbafb4
**Baseline:** green

**What to build:** Users change their display name; the email shows read-only.

- [x] The session refetches so the shell shows the new name

## Test plan (added by /dev:implement-ticket)

Tier `light`. Seams: shared request schema, mock `updateProfile`, the page and the avatar menu end to end.
- `auth.test.ts` (shared): name trimmed, blank rejected.
- `auth.test.ts` (mock): returns the renamed session user; a blank name throws and keeps the old name.
- `e2e/settings.spec.ts`: seed name and read-only email; blank disables Save with an error; rename shows in the avatar menu; reload restores the seed.

## Result

Goal: users change their display name. Added shared `UpdateProfileRequest`, mock `PATCH /auth/me`, `useUpdateProfile` (writes the session cache), `ProfileForm` (name, read-only email, avatar preview, toast) and "Profile" as the first settings section, so `/settings` opens it. The avatar menu now shows name and email and links to the profile.

Proof: `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` (shared 84, web 58 passed), `pnpm exec playwright test --trace off` 65 passed, zero console errors. Screenshot: `.work/proof/t31.png`. VERIFIED.

- Fixed on the way: the avatar menu opened at the bottom-left of the screen. Cause: the trigger's `all: 'unset'` wiped the anchor styles. Replaced by a narrow reset; the menu now opens under the avatar (measured: x 1123, y 40).
- ASK: Editable email? -> No: it is the sign-in address and needs verification, out of phase 1.
- Applied: test-plan (light), test-tdd, review: one pass by me (light).
