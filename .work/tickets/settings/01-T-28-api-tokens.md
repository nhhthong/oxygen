# T-28: Settings sections and API tokens

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** None (can start immediately)
**Status:** ready
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/64
**New infrastructure:** none
**Files:** packages/shared/src/token.ts, packages/shared/src/token.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tokens.ts, apps/web/src/mocks/handlers/tokens.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/tokens.ts, apps/web/src/app/[ws]/settings/layout.tsx, apps/web/src/app/[ws]/settings/page.tsx, apps/web/src/app/[ws]/settings/tokens/page.tsx, apps/web/src/components/settings/SettingsNav.tsx, apps/web/src/components/settings/ApiTokens.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/e2e/shell.spec.ts
**Proof:** Vitest: a created token returns its secret once and lists only its prefix; revoke removes it. Playwright: `/acme/settings/tokens` creates "CI bot", shows the secret once, the list shows the prefix; revoke removes the row; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Settings gets its sections (profile, members, API tokens, MCP, LLM key) and the API tokens page: create a personal token, copy its secret once, revoke it.

- [ ] The secret is shown only in the create result, never in the list
- [ ] Revoke asks for confirmation

## Test plan (added by /dev:implement-ticket)

## Result
