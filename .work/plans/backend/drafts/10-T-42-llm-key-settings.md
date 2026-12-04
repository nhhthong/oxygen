# T-42: Workspace-scoped LLM key settings

**Type:** feature
**Parent:** backend
**Requirements:** R2.2
**Blocked by:** T-35
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/llm/llm.module.ts, apps/api/src/llm/llm.controller.ts, apps/api/src/llm/llm.service.ts, apps/api/test/llm.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves Owner/Admin `PUT/DELETE /api/workspaces/:slug/llm-key`, masked last-4-char `GET` for members, non-member `404`, and `D-6` base URL validation
**Step:**
**Base:**
**Baseline:**

**What to build:** Encrypted workspace-scoped LLM key management (`GET/PUT/DELETE /api/workspaces/:slug/llm-key`) supporting Anthropic and OpenAI-compatible providers, enforcing `D-6` role checks (Owner/Admin write, member masked read, non-member `404`) and base URL rules (`https` or `http` to localhost only).

- [ ] `WorkspaceLlmKey` Prisma model stores encrypted API key and provider/baseUrl config
- [ ] Only Owners and Admins can `PUT` or `DELETE` the key (`403` for Member/Guest, `404` for non-members)
- [ ] `GET` returns masked key (last 4 characters) for any workspace member, `404` for non-members
- [ ] OpenAI-compatible `baseUrl` rejects non-`https` URLs except `http` to `localhost`, `127.0.0.1`, or `[::1]` (`D-6`)

## Test plan (added by /dev:implement-ticket)

## Result
