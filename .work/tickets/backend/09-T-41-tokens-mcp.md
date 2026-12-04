# T-41: Personal API tokens and Streamable HTTP MCP server

**Tracker:** https://github.com/nhhthong/oxygen/issues/91
**Type:** feature
**Parent:** backend
**Requirements:** R2.1
**Blocked by:** T-37 (#87)
**Status:** in-review
**New infrastructure:** MCP server
**Files:** apps/api/package.json, apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/projects/projects.module.ts, apps/api/src/tokens/tokens.module.ts, apps/api/src/tokens/tokens.controller.ts, apps/api/src/tokens/tokens.service.ts, apps/api/src/mcp/mcp.module.ts, apps/api/src/mcp/mcp.controller.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/test/mcp.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` creates an `oxy_` token via `POST /api/tokens`, calls `POST /mcp` over Streamable HTTP to execute all 8 read/write tools under the token owner's permissions, and verifies `viaAgent: true` in `TaskActivity`
**Step:** deliver
**Base:** b9b6b51
**Baseline:** green

**What to build:** Personal API token management (`/api/tokens` with hashed storage and `oxy_` prefix) and a Streamable HTTP MCP server at `/mcp` exposing `list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign`, and `comment` under the token owner's workspace permissions, logging every write as `"via agent"`.

- [x] `ApiToken` Prisma model stores hashed tokens (`GET/POST /api/tokens`, `DELETE /api/tokens/:id` per `packages/shared/src/token.ts`)
- [x] `POST /mcp` authenticates Bearer personal API tokens and serves Streamable HTTP MCP transport
- [x] `WorkspaceToolsService` implements all 8 tools (`list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign`, `comment`) scoped to workspaces the token owner belongs to
- [x] Every MCP write records `TaskActivity` with `viaAgent: true`

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `/api/tokens`, `/api/tokens/:id`, `/mcp` (Streamable HTTP)
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `b9b6b51`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Token CRUD (`oxy_` secret, SHA-256 hash, revoke 204/404) | integration | `mcp.spec.ts` | `packages/shared/src/token.ts` |
| Streamable HTTP `/mcp` 8 tools + `viaAgent: true` + 401/non-member/null-byte isolation | integration | `mcp.spec.ts` | `R2.1`, `docs/DECISIONS.md` |

## Result

- **Goal & change:** Added `ApiToken` Prisma model, `TokensModule` (`/api/tokens` CRUD + SHA-256 Bearer auth), and `McpModule` (`WorkspaceToolsService` + Streamable HTTP `McpController` at `/mcp` with all 8 tools and `viaAgent: true` logging).
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" S3_ENDPOINT="http://localhost:8333" pnpm --filter @oxygen-pm/api test` -> `Test Files 9 passed (9), Tests 13 passed (13)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed Adversary null-byte leak in `McpController` (wrapped all tool calls in `runTool` checking `hasNullByte` and sanitizing errors to `{code}`), reused `@oxygen-pm/shared` Zod shapes in `McpController`, made `Bearer` scheme case-insensitive, and added `try/catch` in `handleMcp`.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
