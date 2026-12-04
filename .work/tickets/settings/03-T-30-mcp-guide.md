# T-30: MCP connection guide

**Type:** feature
**Parent:** settings
**Requirements:** R10.1
**Blocked by:** T-28
**Status:** ready
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/66
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/settings/mcp/page.tsx, apps/web/src/components/settings/McpGuide.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts
**Proof:** Playwright: `/acme/settings/mcp` shows the server URL ending in `/mcp`, a config snippet for Claude Code and one for Claude Desktop with a token placeholder, a copy button, and a link to API tokens; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** A guide to connect an AI agent to Oxygen over MCP: server URL, client config snippets and the tools it offers.

- [ ] Lists the read and write tools from DECISIONS

## Test plan (added by /dev:implement-ticket)

## Result
