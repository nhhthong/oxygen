# T-28: Settings sections and API tokens

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** None (can start immediately)
**Status:** in-review
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/64
**New infrastructure:** none
**Files:** packages/shared/src/token.ts, packages/shared/src/token.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tokens.ts, apps/web/src/mocks/handlers/tokens.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/tokens.ts, apps/web/src/app/[ws]/settings/layout.tsx, apps/web/src/app/[ws]/settings/page.tsx, apps/web/src/app/[ws]/settings/tokens/page.tsx, apps/web/src/components/settings/SettingsNav.tsx, apps/web/src/components/settings/ApiTokens.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/e2e/shell.spec.ts, apps/web/src/components/settings/sections.ts, apps/web/src/components/shell/AppFrame.tsx
**Proof:** Vitest: a created token returns its secret once and lists only its prefix; revoke removes it. Playwright: `/acme/settings/tokens` creates "CI bot", shows the secret once, the list shows the prefix; revoke removes the row; zero console errors.
**Step:** close
**Base:** ef170f1
**Baseline:** green

**What to build:** Settings gets its sections (profile, members, API tokens, MCP, LLM key) and the API tokens page: create a personal token, copy its secret once, revoke it.

- [x] The secret is shown only in the create result, never in the list
- [x] Revoke asks for confirmation

## Test plan (added by /dev:implement-ticket)

Tier `light`. Seams: shared schema (name trim), mock token store (issue/list/revoke), the page end to end.
- `token.test.ts`: name trimmed, blank and over-long rejected.
- `tokens.test.ts`: secret `oxy_` + 32 chars, prefix = first 8, list newest first and never holds a secret, revoke only the owner's.
- `e2e/settings.spec.ts`: index redirects to tokens; empty state; validation; secret shown once in the dialog, gone after Done; row has prefix and "Never"; revoke via confirm empties the list.

## Result

Goal: personal API tokens in settings, the secret shown once. Added the settings layout (section nav, `/[ws]/settings` redirects to the first section), shared `token.ts`, mock `GET/POST /tokens` and `DELETE /tokens/:id`, `useApiTokens`/`useCreateApiToken`/`useRevokeApiToken`, and `ApiTokens` (Table, create Dialog with CodeBlock copy, AlertDialog revoke). The shell's Settings item stays selected on sub-pages.

Proof: `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` (shared 79, web 51 passed), `pnpm exec playwright test --trace off` 61 passed, zero console errors. Screenshots: `.work/proof/t28-secret.png`, `.work/proof/t28-list.png`. VERIFIED.

- ASK: Show nav entries for sections not built yet? -> No: each ticket adds its section to `sections.ts`, so no link 404s; the index redirects to the first one.
- ASK: Tokens per workspace or per user? -> Per user (DECISIONS: "personal API tokens"), at `/api/tokens`.
- ASK: 508 changed lines, over the ~400 cap (tests 113, translations 84): split? -> No: the layout without its first section is an empty page, and the code alone is ~310 lines.
- Gotcha (N-4): a server page importing from a `'use client'` module gets a client reference, not the value (`SETTINGS_SECTIONS` was undefined): `sections.ts` is a plain module.
- Applied: test-plan (light), test-tdd, review: one pass by me (light).
