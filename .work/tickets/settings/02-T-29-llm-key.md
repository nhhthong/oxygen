# T-29: Workspace LLM key

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** T-28
**Status:** in-review
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/65
**New infrastructure:** none
**Files:** packages/shared/src/llm.ts, packages/shared/src/llm.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/llm.ts, apps/web/src/mocks/handlers/llm.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/llm.ts, apps/web/src/app/[ws]/settings/llm/page.tsx, apps/web/src/components/settings/LlmKeyForm.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/src/components/settings/sections.ts
**Proof:** Vitest: saving stores the key and answers only its last 4 characters; OpenAI-compatible needs a base URL. Playwright: save an Anthropic key, the page shows it masked; remove clears it; zero console errors.
**Step:** close
**Base:** cb1e8de
**Baseline:** green

**What to build:** The workspace's LLM provider and key for the assistant: save, see it masked, replace or remove it.

- [x] The full key is never sent back to the browser

## Test plan (added by /dev:implement-ticket)

Tier `light`. Seams: shared request schema, mock key store, the page end to end.
- `llm.test.ts` (shared): key trimmed; OpenAI-compatible needs an http(s) base URL; short key rejected.
- `llm.test.ts` (mock): answers only `last4`, never the key; a save replaces the earlier key; a missing base URL throws.
- `e2e/settings.spec.ts`: validation, save Anthropic shows `••••wxyz` and not the key; replace with OpenAI-compatible needs the base URL; remove via confirm returns to the form.

## Result

Goal: the workspace's LLM provider and key, saved and shown masked. Added shared `llm.ts` (`LlmProvider`, `SaveLlmKeyRequest` discriminated on provider, `LlmKeySettings`), mock `GET/PUT/DELETE /workspaces/:slug/llm-key`, `useLlmKey`/`useSaveLlmKey`/`useRemoveLlmKey`, and `LlmKeyForm` (RadioList, password TextInput, MetadataList summary, AlertDialog remove). Settings nav gains "LLM key".

Proof: `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` (shared 82, web 54 passed), `pnpm exec playwright test --trace off` 62 passed, zero console errors. Screenshots: `.work/proof/t29-form.png`, `.work/proof/t29-saved.png`. VERIFIED.

- ASK: Who may change the key? -> Any member in phase 1: the mock has no role checks anywhere yet. Follow-up: owner/admin only once the API enforces roles.
- ASK: Provider ids? -> `anthropic` and `openai-compatible` (DECISIONS: "Anthropic or OpenAI-compatible").
- Applied: test-plan (light), test-tdd, review: one pass by me (light).
