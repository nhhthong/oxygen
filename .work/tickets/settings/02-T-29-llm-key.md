# T-29: Workspace LLM key

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** T-28
**Status:** ready
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/65
**New infrastructure:** none
**Files:** packages/shared/src/llm.ts, packages/shared/src/llm.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/llm.ts, apps/web/src/mocks/handlers/llm.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/llm.ts, apps/web/src/app/[ws]/settings/llm/page.tsx, apps/web/src/components/settings/LlmKeyForm.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts
**Proof:** Vitest: saving stores the key and answers only its last 4 characters; OpenAI-compatible needs a base URL. Playwright: save an Anthropic key, the page shows it masked; remove clears it; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** The workspace's LLM provider and key for the assistant: save, see it masked, replace or remove it.

- [ ] The full key is never sent back to the browser

## Test plan (added by /dev:implement-ticket)

## Result
