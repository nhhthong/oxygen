# T-41: Personal API tokens and Streamable HTTP MCP server

**Type:** feature
**Parent:** backend
**Requirements:** R2.1
**Blocked by:** T-37
**Status:** ready
**New infrastructure:** MCP server
**Files:** apps/api/prisma/schema.prisma, apps/api/src/tokens/tokens.module.ts, apps/api/src/tokens/tokens.controller.ts, apps/api/src/mcp/mcp.module.ts, apps/api/src/mcp/mcp.controller.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/test/mcp.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` creates an `oxy_` token via `POST /api/tokens`, calls `POST /mcp` over Streamable HTTP to execute all 8 read/write tools under the token owner's permissions, and verifies `viaAgent: true` in `TaskActivity`
**Step:**
**Base:**
**Baseline:**

**What to build:** Personal API token management (`/api/tokens` with hashed storage and `oxy_` prefix) and a Streamable HTTP MCP server at `/mcp` exposing `list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign`, and `comment` under the token owner's workspace permissions, logging every write as `"via agent"`.

- [ ] `ApiToken` Prisma model stores hashed tokens (`GET/POST /api/tokens`, `DELETE /api/tokens/:id` per `packages/shared/src/token.ts`)
- [ ] `POST /mcp` authenticates Bearer personal API tokens and serves Streamable HTTP MCP transport
- [ ] `WorkspaceToolsService` implements all 8 tools (`list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign`, `comment`) scoped to workspaces the token owner belongs to
- [ ] Every MCP write records `TaskActivity` with `viaAgent: true` (and is testable end-to-end)

## Test plan (added by /dev:implement-ticket)

## Result
