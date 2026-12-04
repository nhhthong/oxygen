# T-42: Workspace-scoped LLM key settings

**Tracker:** https://github.com/nhhthong/oxygen/issues/92
**Type:** feature
**Parent:** backend
**Requirements:** R2.2
**Blocked by:** T-35 (#85)
**Status:** in-review
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/llm/llm.module.ts, apps/api/src/llm/llm.controller.ts, apps/api/src/llm/llm.service.ts, apps/api/test/llm.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves Owner/Admin `PUT/DELETE /api/workspaces/:slug/llm-key`, masked last-4-char `GET` for members, non-member `404`, and `D-6` base URL validation
**Step:** deliver
**Base:** 26085ee
**Baseline:** green

**What to build:** Encrypted workspace-scoped LLM key management (`GET/PUT/DELETE /api/workspaces/:slug/llm-key`) supporting Anthropic and OpenAI-compatible providers, enforcing `D-6` role checks (Owner/Admin write, member masked read, non-member `404`) and base URL rules (`https` or `http` to localhost only).

- [x] `WorkspaceLlmKey` Prisma model stores encrypted API key and provider/baseUrl config
- [x] Only Owners and Admins can `PUT` or `DELETE` the key (`403` for Member/Guest, `404` for non-members)
- [x] `GET` returns masked key (last 4 characters) for any workspace member, `404` for non-members
- [x] OpenAI-compatible `baseUrl` rejects non-`https` URLs except `http` to `localhost`, `127.0.0.1`, or `[::1]` (`D-6`)

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `GET/PUT/DELETE /api/workspaces/:slug/llm-key`, `LlmService.getDecryptedKey`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `26085ee`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Owner/Admin `PUT/DELETE`, Member `GET` masked / `403`, non-member `404` | integration | `llm.spec.ts` | `D-6`, `packages/shared/src/llm.ts` |
| `D-6` `baseUrl` validation & AES-256-GCM decrypt round-trip | integration | `llm.spec.ts` | `D-6`, `packages/shared/src/llm.ts` |

## Result

- **Goal & change:** Added `WorkspaceLlmKey` Prisma model and `LlmModule` (`GET/PUT/DELETE /api/workspaces/:slug/llm-key` with AES-256-GCM encryption, `D-6` role/URL enforcement, and `getDecryptedKey`).
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" S3_ENDPOINT="http://localhost:8333" pnpm --filter @oxygen-pm/api test` -> `Test Files 10 passed (10), Tests 14 passed (14)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed: extracted `toKeySettings` and shared upsert `data`, added `onModuleInit` key check, parsed `LlmProvider` on read, and added Admin + Anthropic test coverage.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
