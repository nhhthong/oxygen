# Epic: backend — Planning Brief

## Goal
Replace Phase 1's in-memory MSW mocks with a real NestJS + PostgreSQL + Prisma + Better Auth backend (`apps/api`), S3/MinIO file uploads, socket.io realtime updates, MCP server (`/mcp`), workspace-keyed AI assistant, and `docker-compose` deployment. Every existing web route (`apps/web`) and shared zod contract (`packages/shared`) must work end-to-end against the real API while keeping CI green (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`).

## Requirements (from `.work/spec-index.md` & `docs/DECISIONS.md`)
- `R0.7` (✅): Stack, backend NestJS + PostgreSQL + Prisma + Better Auth (backend phase). Note in Infrastructure table: "prototype NestJS integration first".
- `R0.8` (✅): Stack, files S3-compatible/MinIO, presigned upload, 25 MB default limit (backend phase). Used by `R9.6` task detail attachments (`FileInput`).
- `R0.9` (✅): Stack, realtime NestJS WebSocket gateway (`socket.io`) (backend phase).
- `R0.10` (✅): Stack, deploy `docker-compose` (`web`, `api`, `postgres`, `minio`) (backend phase). Cloud later.
- `R2.1` (✅): AI, MCP server in the API: Streamable HTTP at `/mcp`, personal API tokens. Read tools: `list_projects`, `list_tasks`, `get_task`, `search`. Write tools: `create_task`, `update_task`, `assign`, `comment`. Token owner's permissions; every write logged and labelled "via agent".
- `R2.2` (✅): AI, in-app assistant using the same tools as MCP. Each workspace brings its own LLM key (Anthropic or OpenAI-compatible). Only Owners/Admins save/replace/remove key; members read it masked (last 4 chars); OpenAI-compatible base URL must be `https` or `http` to localhost only.

## Binding Decisions & Notes
- `D-3`: Mock session id kept in `sessionStorage` in Phase 1; real auth uses Better Auth.
- `D-6`: LLM key — only Owners and Admins change it; members read it masked; non-members get 404 like an unknown workspace. Base URL: `https`, or `http` to `localhost`/`127.0.0.1`/`[::1]` only.
- `D-7`: Members — Owners and Admins invite, change roles, remove; others read the list and may leave. Only Owner grants/changes Owner; at least one Owner always stays (`409 last_owner`); non-member gets 404 like an unknown workspace.
- `D-8`: CI caches `~/.cache/ms-playwright`, runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` (10 min timeout).
- `Open follow-up (spec-index.md)`: Mock handlers for project, task, dashboard, and workspace-home do not check workspace membership; the real API must enforce membership (and non-member 404) everywhere.
- Domain model (`docs/DECISIONS.md`):
  - `User -> Workspace -> Project -> Task`. Workspace roles: `Owner`, `Admin`, `Member`, `Guest`; every member sees every project; keep a `project-member` table for later private projects.
  - Statuses defined per project; new projects get `Backlog`, `Todo`, `In Progress`, `In Review`, `Done`, `Canceled` (categories: `backlog`, `unstarted`, `started`, `done`, `canceled`).
  - Task key `OXY-123` (per-project prefix), rich-text description, status, priority (`None`/`Low`/`Medium`/`High`/`Urgent`), one assignee, due date, labels, creator, timestamps, attachments, comments, activity.

## Code Map (current state)
- Monorepo: `pnpm-workspace.yaml` (`apps/*`, `packages/*`), root `package.json` (`lint`, `typecheck`, `test`, `build`, `e2e`).
- `packages/shared/src/`: zod schemas (`auth.ts`, `workspace.ts`, `project.ts`, `task.ts`, `dashboard.ts`, `chat.ts`, `token.ts`, `llm.ts`, `invite.ts`, `session.ts`, `errors.ts`) + unit tests. Single source of truth for types, mocks, and API validation.
- `apps/web/src/api/`: typed fetch client (`client.ts` calling `/api/*`, gated by `whenApiReady()` in `ready.ts`) + resource clients (`auth.ts`, `workspaces.ts`, `projects.ts`, `tasks.ts`, `dashboard.ts`, `chat.ts`, `tokens.ts`, `llm.ts`, `members.ts`).
- `apps/web/src/mocks/`: MSW browser worker + in-memory `db.ts` + `seed.ts` + handlers for:
  - `/api/auth/*` (`session`, `me`, `signup`, `resend-verification`, `login`, `logout`, `forgot-password`)
  - `/api/workspaces` & `/api/workspaces/:slug` & `/invites` & `/members/:userId`
  - `/api/workspaces/:slug/projects` & `/:key`
  - `/api/workspaces/:slug/tasks` & `/:key`
  - `/api/workspaces/:slug/dashboard`
  - `/api/workspaces/:slug/chat` (`GET/POST /`, `GET /:id`, `POST /:id/messages`)
  - `/api/tokens` (`GET`, `POST`, `DELETE /:id`)
  - `/api/workspaces/:slug/llm-key` (`GET`, `PUT`, `DELETE`)
- `apps/api/`: does NOT exist yet.
- CI (`.github/workflows/ci.yml`): runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` (Playwright builds/starts `apps/web`).

## Infrastructure Table (from `.work/spec-index.md`)
- `NestJS, PostgreSQL, Prisma` (`R0.7`): backend phase
- `Better Auth` (`R0.7`, `R5.1`): backend phase; prototype NestJS integration first
- `S3/MinIO` (`R0.8`, `R9.6`): backend phase
- `socket.io gateway` (`R0.9`): backend phase
- `docker-compose` (`R0.10`): backend phase
- `MCP server` (`R2.1`): backend phase

## Constraints
- **Vertical slice rules**:
  - Each slice cuts a narrow but COMPLETE path through every layer (schema/DB, API, web integration/wiring, tests): vertical, NOT a horizontal slice of one layer.
  - A completed slice is demoable or verifiable on its own.
  - Sized to fit in one fresh context window and stay under the **PR size cap: ~400 changed lines** (excluding lockfiles and generated files).
  - Tests belong to the ticket whose behaviour they prove; ADRs/decisions belong to the ticket that needs them. Never cut a "write tests only" or "write ADR only" ticket.
  - Infrastructure arrives with the first ticket that needs it (do NOT cut an "infrastructure first" ticket for components nothing uses yet).
  - Riskiest unknown first (e.g., Better Auth + NestJS prototype/spike, MCP Streamable HTTP, or core API contract).
  - Keep `packages/shared` zod schemas as the single source of truth; API validates with them.
