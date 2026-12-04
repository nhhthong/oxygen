# T-30: MCP connection guide

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** T-28
**Status:** in-review
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/66
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/settings/mcp/page.tsx, apps/web/src/components/settings/McpGuide.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/src/components/settings/sections.ts
**Proof:** Playwright: `/acme/settings/mcp` shows the server URL ending in `/mcp`, a config snippet for Claude Code and one for Claude Desktop with a token placeholder, a copy button, and a link to API tokens; zero console errors.
**Step:** close
**Base:** 3ac5ca3
**Baseline:** green

**What to build:** A guide to connect an AI agent to Oxygen over MCP: server URL, client config snippets and the tools it offers.

- [x] Lists the read and write tools from DECISIONS

## Test plan (added by /dev:implement-ticket)

Tier `check`-plus-one: a static page, so one e2e test is the proof: URL ends in `/mcp`, both client snippets carry the token placeholder, a copy button, 4 read and 4 write tools, the link reaches API tokens.

## Result

Goal: a guide to connect an agent over MCP. Added `McpGuide` (three steps with CodeBlocks: server URL, `claude mcp add --transport http ... --header "Authorization: Bearer ..."`, Claude Desktop `claude_desktop_config.json` through `mcp-remote`; the tool lists from DECISIONS) at `/[ws]/settings/mcp`, and the "MCP" nav entry.

Proof: `pnpm typecheck` 0, `pnpm lint` 0, `pnpm exec playwright test --trace off` 63 passed, zero console errors. Screenshot: `.work/proof/t30.png`. VERIFIED.

- ASK: Server URL? -> This deployment's origin + `/mcp` (DECISIONS: Streamable HTTP at `/mcp`), read on the client (`useSyncExternalStore`, empty on the server).
- ASK: Claude Desktop config? -> `npx mcp-remote <url> --header Authorization:${AUTH_HEADER}` with the token in `env`: the form the mcp-remote README gives for clients that mangle spaces in args (checked with `npm view mcp-remote readme`).
- Applied: test-plan, review: one pass by me.
