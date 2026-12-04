# Two-way Comparison: backend

## Rubric (1–5 per criterion, written before drafts)
1. **Coverage**: Every requirement (`R0.7`, `R0.8`, `R0.9`, `R0.10`, `R2.1`, `R2.2`) and all existing `/api/*` surface areas have a ticket whose `Proof` shows it done.
2. **Grounding**: Fewest assumptions with no source in `brief.md`.
3. **Risk first**: Riskiest unknowns (Better Auth + NestJS integration, workspace membership/authz, MCP Streamable HTTP) sit in the earliest tickets.
4. **Slices**: Each ticket is a vertical slice verifiable alone, fits one session, and stays near/under the ~400-line PR cap.
5. **Reuse**: Builds on `packages/shared` zod schemas and `apps/web/src/api/*` instead of redefining contracts or breaking Phase 1 MSW mode.
6. **Incremental integration**: Wires real DB/API slice-by-slice with `apps/web` (or toggleable API target) without a big-bang cutover.

## Comparison Table
| Row | Forward | Backward | Action |
|---|---|---|---|
| **Both** | `F1` | `B1` | Keep: Prototype NestJS + Prisma + Better Auth integration (`spike`) |
| **Both** | `F2` | `B2` | Keep: Auth endpoints & web real-API toggle/proxy (`next.config.ts` rewrite + `VITE_API_MODE=real` from B2/F2) |
| **Both** | `F3` | `B3` | Keep: Workspaces, members, invites, and membership/role guard (`404` non-member, `409 last_owner`) |
| **Both** | `F4` | `B4` | Keep: Projects, `ProjectMember`, default task statuses (`409 project_key_taken` from B4) |
| **Both** | `F5` | `B5` | Keep: Tasks CRUD, atomic `OXY-N` keys, bulk update, comments, activity |
| **Both** | `F6` | `B6` | Keep: Workspace dashboard aggregations |
| **Both** | `F7` | `B7` | Keep: S3/MinIO presigned file uploads (25 MB) and task attachments |
| **Both** | `F8` | `B8` | Keep: Realtime `socket.io` gateway with Better Auth cookie auth and workspace rooms |
| **Both** | `F9` | `B9` | Keep: Personal API tokens (`oxy_`) and Streamable HTTP `/mcp` server (8 tools + `viaAgent: true`) |
| **Both (split)** | `F10`, `F11` | `B10` | Keep Forward's split: `F10` (LLM key settings, blocked by #3) and `F11` (AI assistant chat, blocked by #9, #10) to stay under the ~400-line PR cap |
| **Both** | `F12` | `B11` | Keep: `docker-compose` (`web`, `api`, `postgres`, `minio`), `.env.example`, and full-stack CI cutover |

Counts: **Both: 11/11** (100% alignment; >50% threshold met). **Backward only: 0**. **Forward only: 0** (granularity split on `F10`/`F11`). **Order conflict: 0**.

## Rubric Scores & Base
| Criterion | Forward | Backward |
|---|---|---|
| Coverage | 5 | 5 |
| Grounding | 5 (verified `apps/web/src/api/chat.ts` path) | 4 (assumed `/chat/:id/messages`) |
| Risk first | 5 | 5 |
| Slices | 5 (splits LLM key & AI chat under 400-line cap) | 4 (`B10` combines LLM key + AI chat) |
| Reuse | 5 | 5 |
| Incremental integration | 5 | 5 |
| **Total** | **30** | **28** |

**Base:** Forward (`F1–F12`), folded with Backward's concrete details:
- From `B2`: Next.js `/api/*` rewrite in `apps/web/next.config.ts` alongside `VITE_API_MODE` / mock toggle so cookies share origin cleanly.
- From `B4`: `409 project_key_taken` check on duplicate project key.
- From `B11`: `.env.example` documenting `DATABASE_URL`, `BETTER_AUTH_SECRET`, `LLM_ENCRYPTION_KEY`, and S3/MinIO vars.

## Risks & Watchpoints
- **Ticket 1 (Better Auth + NestJS spike)**: Better Auth raw request/response handling inside NestJS (Express/Fastify adapter) and `Session` schema mapping. Must be proven in the spike before building `T-2`..`T-11`.
- **Ticket 3 (MembershipGuard)**: Every workspace-scoped endpoint must return `404` for non-members (Phase 1 open follow-up).
- **Ticket 5 (Tasks)**: Atomic `OXY-N` sequence counter under concurrent task creation; keep PR size under ~400 lines.
- **Ticket 9 (MCP `/mcp`)**: `@modelcontextprotocol/sdk` Streamable HTTP transport inside NestJS controller + Bearer `oxy_` token auth.
- **Ticket 12 (`docker-compose` + CI)**: Keeping full-stack `pnpm e2e` within CI's 10-minute timeout (`D-8`).
