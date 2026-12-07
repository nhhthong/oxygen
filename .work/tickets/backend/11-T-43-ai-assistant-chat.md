# T-43: In-app AI assistant chat backed by MCP toolset

**Type:** feature
**Parent:** backend
**Requirements:** R2.2
**Blocked by:** T-41, T-42
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/chat/chat.module.ts, apps/api/src/chat/chat.controller.ts, apps/api/src/chat/chat.service.ts, apps/api/src/chat/assistant.service.ts, apps/api/test/chat.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` (with a local mock LLM HTTP server) proves `/api/workspaces/:slug/conversations` persists conversations/messages and executes Anthropic/OpenAI-compatible tool calls via `WorkspaceToolsService`
**Step:**
**Base:**
**Baseline:**

**What to build:** Real in-app AI assistant endpoints matching `apps/web/src/api/chat.ts` (`/api/workspaces/:slug/conversations`), persisting chat history in PostgreSQL and calling the workspace's configured LLM provider (Anthropic or OpenAI-compatible) with the shared `WorkspaceToolsService` toolset from `T-41`.

- [x] `Conversation` and `ChatMessage` Prisma models persist workspace-scoped conversations and messages per `packages/shared/src/chat.ts`
- [x] Assistant decrypts the workspace LLM key (`T-42`) and runs tool-calling loops against Anthropic or OpenAI-compatible endpoints using `WorkspaceToolsService` (`T-41`)
- [x] All tool writes are scoped to the authenticated user's permissions and logged with `viaAgent: true`
- [x] Integration tests against a local mock LLM server verify conversation CRUD, tool execution, and non-member `404`

## Test plan (added by /dev:implement-ticket)
- `apps/api/test/chat.spec.ts`: local Node HTTP mock server simulating Anthropic `/v1/messages` and OpenAI-compatible `/chat/completions` tool-calling loops, verifying `llm_key_not_configured` `400`, task creation & commenting with `viaAgent: true`, conversation persistence, per-user isolation, and non-member `404`.

## Result
- Implemented `Conversation` / `ChatMessage` Prisma models and `ChatModule` (`ChatController`, `ChatService`, `AssistantService`).
- Proof: `pnpm --filter @oxygen-pm/api test` (`test/chat.spec.ts` + 11 specs, 16/16 passed). Verdict: VERIFIED.
