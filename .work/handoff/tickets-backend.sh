#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/oxygen"

create_issue() {
  local title="$1"
  local label="$2"
  local body="$3"
  gh api --method POST "repos/$REPO/issues" \
    -f title="$title" \
    -f body="$body" \
    -f "labels[]=$label" \
    --jq '[.number, .id] | @tsv'
}

add_sub_issue() {
  local parent_num="$1"
  local child_id="$2"
  gh api --method POST "repos/$REPO/issues/$parent_num/sub_issues" -F sub_issue_id="$child_id" >/dev/null
}

add_blocked_by() {
  local child_num="$1"
  local blocker_id="$2"
  gh api --method POST "repos/$REPO/issues/$child_num/dependencies/blocked_by" -F issue_id="$blocker_id" >/dev/null
}

# 0. Epic: backend
read -r epic_num epic_id < <(create_issue "Epic: Backend (NestJS, Postgres, Prisma, Better Auth, MinIO, Socket.IO, MCP, AI Chat, Docker)" "epic" "$(cat <<'EOF'
Backend phase (`R0.7–R0.10`, `R2.1`, `R2.2`): replace Phase 1's in-memory MSW mocks with a real NestJS + PostgreSQL + Prisma + Better Auth backend (`apps/api`), S3/MinIO file uploads, socket.io realtime updates, MCP server (`/mcp`), workspace-keyed AI assistant, and `docker-compose` deployment.
EOF
)")
echo "Created epic #$epic_num"

# 1. T-33 (spike)
read -r t33_num t33_id < <(create_issue "T-33: Prototype NestJS, Prisma, and Better Auth integration" "spike" "$(cat <<EOF
## Parent
#$epic_num

## What to build
A minimal runnable NestJS service (\`apps/api\`) connected to PostgreSQL via Prisma and Better Auth, proving that Better Auth mounts cleanly in NestJS, persists users/sessions in Postgres, and returns a valid \`Session\` cookie on \`GET /api/auth/session\` and \`GET /api/health\`.

## Requirements
R0.7

## New infrastructure
NestJS, PostgreSQL, Prisma, Better Auth

## Files
apps/api/package.json, apps/api/tsconfig.json, apps/api/src/main.ts, apps/api/src/app.module.ts, apps/api/src/prisma/prisma.service.ts, apps/api/src/auth/auth.ts, apps/api/prisma/schema.prisma, apps/api/test/auth-spike.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` passes signup -> login -> \`GET /api/auth/session\` returning 200 \`Session\` with \`Set-Cookie\` against PostgreSQL

## Acceptance criteria
- [ ] \`apps/api\` workspace package (\`@oxygen-pm/api\`) builds, lints, and typechecks in the pnpm monorepo
- [ ] Prisma connects to PostgreSQL and applies the initial Better Auth schema (\`User\`, \`Session\`, \`Account\`, \`Verification\`)
- [ ] \`GET /api/health\` returns 200 and Better Auth handles signup, login, and \`GET /api/auth/session\` with \`Set-Cookie\`
- [ ] Integration test proves the auth round-trip against PostgreSQL and documents any NestJS/Better Auth adapter findings in \`.work/notes.md\`
EOF
)")
add_sub_issue "$epic_num" "$t33_id"
echo "T-33 -> #$t33_num"

# 2. T-34 (feature, blocked by T-33)
read -r t34_num t34_id < <(create_issue "T-34: Auth endpoints and web real-API proxy toggle" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Complete the \`/api/auth/*\` contract (\`session\`, \`me\`, \`signup\`, \`resend-verification\`, \`login\`, \`logout\`, \`forgot-password\`) backed by Better Auth + Prisma, and add a real-API proxy/mode toggle in \`apps/web\` so web auth flows talk to \`apps/api\` without breaking Phase 1 MSW tests.

## Requirements
R0.7

## New infrastructure
none

## Files
apps/api/src/auth/auth.module.ts, apps/api/src/auth/auth.controller.ts, apps/api/src/auth/auth.guard.ts, apps/api/src/common/zod-validation.pipe.ts, apps/api/test/auth.spec.ts, apps/web/next.config.ts, apps/web/src/api/ready.ts, apps/web/src/mocks/MockProvider.tsx

## Proof
\`pnpm --filter @oxygen-pm/api test\` verifies all \`/api/auth/*\` endpoints against \`packages/shared\` schemas, and \`apps/web\` login/signup/session/profile work against \`apps/api\` when real-API mode is enabled while Phase 1 MSW CI remains green

## Acceptance criteria
- [ ] All \`/api/auth/*\` routes validate requests and serialize responses using \`packages/shared\` zod schemas
- [ ] \`AuthGuard\` protects authenticated routes (\`PATCH /api/auth/me\`) and returns \`401\` when unauthenticated
- [ ] \`apps/web\` routes \`/api/*\` to \`apps/api\` when real-API mode is enabled (via \`next.config.ts\` rewrite and mock worker toggle), leaving default MSW mode green
- [ ] Integration tests cover signup, login, session, profile update, logout, forgot-password, and resend-verification
EOF
)")
add_sub_issue "$epic_num" "$t34_id"
add_blocked_by "$t34_num" "$t33_id"
echo "T-34 -> #$t34_num"

# 3. T-35 (feature, blocked by T-34)
read -r t35_num t35_id < <(create_issue "T-35: Workspaces, members, invites, and membership guard" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Real workspace, membership, and invite persistence in PostgreSQL along with a shared \`WorkspaceMemberGuard\` enforcing workspace membership (\`404\` for non-members) and role rules (\`D-7\`) across workspace endpoints.

## Requirements
R0.7

## New infrastructure
none

## Files
apps/api/prisma/schema.prisma, apps/api/src/common/workspace-member.guard.ts, apps/api/src/workspaces/workspaces.module.ts, apps/api/src/workspaces/workspaces.controller.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/workspaces.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` proves workspace creation, home, invites, role changes, \`409 last_owner\`, Owner-only Owner grant, and non-member \`404\`

## Acceptance criteria
- [ ] \`Workspace\`, \`WorkspaceMember\`, \`WorkspaceInvite\`, and \`ProjectMember\` Prisma models are migrated
- [ ] \`POST/GET /api/workspaces\`, \`GET /api/workspaces/:slug\`, and \`/invites\` create workspaces, assign \`Owner\` to creator, and manage invites
- [ ] \`PATCH/DELETE /api/workspaces/:slug/members/:userId\` enforces \`D-7\` (Owner/Admin only, Owner-only Owner grant/change, \`409 last_owner\`, members may leave)
- [ ] Non-members receive \`404\` on all workspace-scoped routes via \`WorkspaceMemberGuard\`
EOF
)")
add_sub_issue "$epic_num" "$t35_id"
add_blocked_by "$t35_num" "$t34_id"
echo "T-35 -> #$t35_num"

# 4. T-36 (feature, blocked by T-35)
read -r t36_num t36_id < <(create_issue "T-36: Projects, project members, and default task statuses" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Real project and per-project task status persistence in PostgreSQL, creating the 6 default statuses (\`Backlog\`, \`Todo\`, \`In Progress\`, \`In Review\`, \`Done\`, \`Canceled\`) and \`ProjectMember\` rows while keeping every project readable by workspace members.

## Requirements
R0.7

## New infrastructure
none

## Files
apps/api/prisma/schema.prisma, apps/api/src/projects/projects.module.ts, apps/api/src/projects/projects.controller.ts, apps/api/src/projects/projects.service.ts, apps/api/test/projects.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` proves \`POST/GET /api/workspaces/:slug/projects\` and \`GET /:key\` create 6 default statuses, populate \`ProjectMember\`, return \`409 project_key_taken\` on duplicate key, and return \`404\` for non-members

## Acceptance criteria
- [ ] \`Project\`, \`ProjectMember\`, and \`TaskStatus\` Prisma models are migrated
- [ ] \`POST /api/workspaces/:slug/projects\` creates the project with 6 default statuses, populates \`ProjectMember\`, and returns \`409 project_key_taken\` on duplicate key
- [ ] \`GET /api/workspaces/:slug/projects\` and \`GET /api/workspaces/:slug/projects/:key\` return \`packages/shared\`-compliant payloads with open task count and progress
- [ ] Non-members receive \`404\` via \`WorkspaceMemberGuard\`
EOF
)")
add_sub_issue "$epic_num" "$t36_id"
add_blocked_by "$t36_num" "$t35_id"
echo "T-36 -> #$t36_num"

# 5. T-37 (feature, blocked by T-36)
read -r t37_num t37_id < <(create_issue "T-37: Tasks CRUD, atomic keys, bulk update, comments, and activity" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Full PostgreSQL persistence for tasks, labels, comments, and \`TaskActivity\` with atomic per-project \`KEY-N\` sequence generation, list filtering/sorting, bulk updates, and task detail endpoints.

## Requirements
R0.7

## New infrastructure
none

## Files
apps/api/prisma/schema.prisma, apps/api/src/tasks/tasks.module.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` proves sequential \`OXY-N\` key generation, filtering/sorting, bulk \`PATCH /tasks\`, single-task update/comment, \`TaskActivity\` logging, and non-member \`404\`

## Acceptance criteria
- [ ] \`Task\`, \`TaskComment\`, and \`TaskActivity\` Prisma models are migrated with atomic per-project sequence counter
- [ ] \`POST /api/workspaces/:slug/tasks\` generates sequential \`KEY-N\` keys safely under concurrent requests and records creation activity
- [ ] \`GET /api/workspaces/:slug/tasks\` supports status, priority, assignee, label, project, and search filters; \`PATCH /tasks\` supports bulk status/assignee updates
- [ ] \`GET /api/workspaces/:slug/tasks/:key\`, \`PATCH /tasks/:key\`, and \`POST /tasks/:key/comments\` return \`TaskDetail\` with comments and activity; non-members get \`404\`
EOF
)")
add_sub_issue "$epic_num" "$t37_id"
add_blocked_by "$t37_num" "$t36_id"
echo "T-37 -> #$t37_num"

# 6. T-38 (feature, blocked by T-37)
read -r t38_num t38_id < <(create_issue "T-38: Workspace dashboard aggregations" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Real PostgreSQL aggregations for \`GET /api/workspaces/:slug/dashboard\` supporting 7/30/90-day ranges: 4 stat cards (open, overdue, done in 7 days, active projects), tasks by status, progress per project, workload per person, and recent activity.

## Requirements
R0.7

## New infrastructure
none

## Files
apps/api/src/dashboard/dashboard.module.ts, apps/api/src/dashboard/dashboard.controller.ts, apps/api/src/dashboard/dashboard.service.ts, apps/api/test/dashboard.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` proves \`GET /api/workspaces/:slug/dashboard?range=7|30|90\` returns \`packages/shared\` \`Dashboard\` metrics from PostgreSQL and \`404\` for non-members

## Acceptance criteria
- [ ] \`GET /api/workspaces/:slug/dashboard?range=7|30|90\` computes all metrics from PostgreSQL and validates against \`packages/shared\` schema
- [ ] Open/overdue/done counts respect status categories (\`backlog\`, \`unstarted\`, \`started\`, \`done\`, \`canceled\`)
- [ ] Non-members receive \`404\` via \`WorkspaceMemberGuard\`
- [ ] Integration test covers range filtering, empty workspace, and multi-project/multi-assignee aggregations
EOF
)")
add_sub_issue "$epic_num" "$t38_id"
add_blocked_by "$t38_num" "$t37_id"
echo "T-38 -> #$t38_num"

# 7. T-39 (feature, blocked by T-37)
read -r t39_num t39_id < <(create_issue "T-39: S3/MinIO presigned file uploads and task attachments" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
S3-compatible / MinIO presigned upload and download flow for task attachments with a 25 MB default size limit, persisted attachment metadata in PostgreSQL, and \`apps/web\` attachment API wiring.

## Requirements
R0.8

## New infrastructure
S3/MinIO

## Files
packages/shared/src/task.ts, apps/api/prisma/schema.prisma, apps/api/src/files/files.module.ts, apps/api/src/files/s3.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/files.spec.ts, apps/web/src/api/tasks.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` presigns upload URL (rejecting > 25 MB), uploads blob to MinIO, attaches metadata to task, and \`GET /tasks/:key\` returns attachment with download URL

## Acceptance criteria
- [ ] \`TaskAttachment\` schema added to \`packages/shared\` and Prisma
- [ ] Presigned upload endpoint validates file size (\`<= 25 MB\` default), content type, and workspace membership (\`404\` non-member)
- [ ] Confirming/attaching stores metadata in PostgreSQL and \`GET /tasks/:key\` returns attachments with presigned download URLs
- [ ] Integration test verifies upload, download, > 25 MB rejection, and non-member \`404\` against MinIO/S3
EOF
)")
add_sub_issue "$epic_num" "$t39_id"
add_blocked_by "$t39_num" "$t37_id"
echo "T-39 -> #$t39_num"

# 8. T-40 (feature, blocked by T-37)
read -r t40_num t40_id < <(create_issue "T-40: Realtime socket.io gateway for task and comment events" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
A NestJS \`socket.io\` WebSocket gateway authenticating Better Auth session cookies on handshake, scoping connections to \`workspace:<slug>\` rooms after membership verification, and broadcasting live task and comment updates to \`apps/web\`.

## Requirements
R0.9

## New infrastructure
socket.io gateway

## Files
apps/api/src/realtime/realtime.module.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/realtime.spec.ts, apps/web/src/api/realtime.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` connects an authenticated \`socket.io\` client to \`workspace:<slug>\`, rejects non-members, and receives live events when a task or comment is created or updated

## Acceptance criteria
- [ ] \`RealtimeGateway\` authenticates Better Auth session cookies on WebSocket handshake and rejects unauthenticated connections
- [ ] Joining \`workspace:<slug>\` verifies workspace membership and denies non-members
- [ ] Task creation, updates, bulk updates, and comments emit scoped events to \`workspace:<slug>\`
- [ ] \`apps/web\` realtime client subscribes to workspace room events and invalidates TanStack Query task caches
EOF
)")
add_sub_issue "$epic_num" "$t40_id"
add_blocked_by "$t40_num" "$t37_id"
echo "T-40 -> #$t40_num"

# 9. T-41 (feature, blocked by T-37)
read -r t41_num t41_id < <(create_issue "T-41: Personal API tokens and Streamable HTTP MCP server" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Personal API token management (\`/api/tokens\` with hashed storage and \`oxy_\` prefix) and a Streamable HTTP MCP server at \`/mcp\` exposing \`list_projects\`, \`list_tasks\`, \`get_task\`, \`search\`, \`create_task\`, \`update_task\`, \`assign\`, and \`comment\` under the token owner's workspace permissions, logging every write as \`"via agent"\`.

## Requirements
R2.1

## New infrastructure
MCP server

## Files
apps/api/prisma/schema.prisma, apps/api/src/tokens/tokens.module.ts, apps/api/src/tokens/tokens.controller.ts, apps/api/src/mcp/mcp.module.ts, apps/api/src/mcp/mcp.controller.ts, apps/api/src/mcp/workspace-tools.service.ts, apps/api/test/mcp.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` creates an \`oxy_\` token via \`POST /api/tokens\`, calls \`POST /mcp\` over Streamable HTTP to execute all 8 read/write tools under the token owner's permissions, and verifies \`viaAgent: true\` in \`TaskActivity\`

## Acceptance criteria
- [ ] \`ApiToken\` Prisma model stores hashed tokens (\`GET/POST /api/tokens\`, \`DELETE /api/tokens/:id\` per \`packages/shared/src/token.ts\`)
- [ ] \`POST /mcp\` authenticates Bearer personal API tokens and serves Streamable HTTP MCP transport
- [ ] \`WorkspaceToolsService\` implements all 8 tools (\`list_projects\`, \`list_tasks\`, \`get_task\`, \`search\`, \`create_task\`, \`update_task\`, \`assign\`, \`comment\`) scoped to workspaces the token owner belongs to
- [ ] Every MCP write records \`TaskActivity\` with \`viaAgent: true\`
EOF
)")
add_sub_issue "$epic_num" "$t41_id"
add_blocked_by "$t41_num" "$t37_id"
echo "T-41 -> #$t41_num"

# 10. T-42 (feature, blocked by T-35)
read -r t42_num t42_id < <(create_issue "T-42: Workspace-scoped LLM key settings" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Encrypted workspace-scoped LLM key management (\`GET/PUT/DELETE /api/workspaces/:slug/llm-key\`) supporting Anthropic and OpenAI-compatible providers, enforcing \`D-6\` role checks (Owner/Admin write, member masked read, non-member \`404\`) and base URL rules (\`https\` or \`http\` to localhost only).

## Requirements
R2.2

## New infrastructure
none

## Files
apps/api/prisma/schema.prisma, apps/api/src/llm/llm.module.ts, apps/api/src/llm/llm.controller.ts, apps/api/src/llm/llm.service.ts, apps/api/test/llm.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` proves Owner/Admin \`PUT/DELETE /api/workspaces/:slug/llm-key\`, masked last-4-char \`GET\` for members, non-member \`404\`, and \`D-6\` base URL validation

## Acceptance criteria
- [ ] \`WorkspaceLlmKey\` Prisma model stores encrypted API key and provider/baseUrl config
- [ ] Only Owners and Admins can \`PUT\` or \`DELETE\` the key (\`403\` for Member/Guest, \`404\` for non-members)
- [ ] \`GET\` returns masked key (last 4 characters) for any workspace member, \`404\` for non-members
- [ ] OpenAI-compatible \`baseUrl\` rejects non-\`https\` URLs except \`http\` to \`localhost\`, \`127.0.0.1\`, or \`[::1]\` (\`D-6\`)
EOF
)")
add_sub_issue "$epic_num" "$t42_id"
add_blocked_by "$t42_num" "$t35_id"
echo "T-42 -> #$t42_num"

# 11. T-43 (feature, blocked by T-41, T-42)
read -r t43_num t43_id < <(create_issue "T-43: In-app AI assistant chat backed by MCP toolset" "feature" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Real in-app AI assistant endpoints matching \`apps/web/src/api/chat.ts\` (\`/api/workspaces/:slug/conversations\`), persisting chat history in PostgreSQL and calling the workspace's configured LLM provider (Anthropic or OpenAI-compatible) with the shared \`WorkspaceToolsService\` toolset from #$t41_num.

## Requirements
R2.2

## New infrastructure
none

## Files
apps/api/prisma/schema.prisma, apps/api/src/chat/chat.module.ts, apps/api/src/chat/chat.controller.ts, apps/api/src/chat/chat.service.ts, apps/api/src/chat/assistant.service.ts, apps/api/test/chat.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/api test\` (with a local mock LLM HTTP server) proves \`/api/workspaces/:slug/conversations\` persists conversations/messages and executes Anthropic/OpenAI-compatible tool calls via \`WorkspaceToolsService\`

## Acceptance criteria
- [ ] \`Conversation\` and \`ChatMessage\` Prisma models persist workspace-scoped conversations and messages per \`packages/shared/src/chat.ts\`
- [ ] Assistant decrypts the workspace LLM key (#$t42_num) and runs tool-calling loops against Anthropic or OpenAI-compatible endpoints using \`WorkspaceToolsService\` (#$t41_num)
- [ ] All tool writes are scoped to the authenticated user's permissions and logged with \`viaAgent: true\`
- [ ] Integration tests against a local mock LLM server verify conversation CRUD, tool execution, and non-member \`404\`
EOF
)")
add_sub_issue "$epic_num" "$t43_id"
add_blocked_by "$t43_num" "$t41_id"
add_blocked_by "$t43_num" "$t42_id"
echo "T-43 -> #$t43_num"

# 12. T-44 (task, blocked by T-38, T-39, T-40, T-43)
read -r t44_num t44_id < <(create_issue "T-44: Docker Compose deployment and full-stack CI cutover" "task" "$(cat <<EOF
## Parent
#$epic_num

## What to build
Self-hosted \`docker-compose.yml\` running \`web\`, \`api\`, \`postgres\`, and \`minio\` with healthchecks and \`.env.example\`, plus CI updates so full-stack build, API tests, and Playwright smoke tests pass together within the 10-minute CI budget (\`D-8\`).

## Requirements
R0.10

## New infrastructure
docker-compose

## Files
docker-compose.yml, .env.example, apps/api/Dockerfile, apps/web/Dockerfile, .github/workflows/ci.yml

## Proof
\`docker compose up -d --build\` starts healthy \`web\`, \`api\`, \`postgres\`, and \`minio\` services and \`pnpm lint && pnpm typecheck && pnpm test && pnpm e2e\` passes in CI

## Acceptance criteria
- [ ] \`docker-compose.yml\` and Dockerfiles for \`apps/web\` and \`apps/api\` build and start \`web\`, \`api\`, \`postgres\`, and \`minio\` cleanly
- [ ] \`.env.example\` documents all required environment variables (\`DATABASE_URL\`, \`BETTER_AUTH_SECRET\`, \`LLM_ENCRYPTION_KEY\`, S3/MinIO config)
- [ ] \`docker compose up -d --build\` reaches healthy state and serves \`apps/web\` backed by \`apps/api\`
- [ ] \`.github/workflows/ci.yml\` runs \`pnpm lint\`, \`pnpm typecheck\`, \`pnpm test\`, and \`pnpm e2e\` green within the 10-minute timeout
EOF
)")
add_sub_issue "$epic_num" "$t44_id"
add_blocked_by "$t44_num" "$t38_id"
add_blocked_by "$t44_num" "$t39_id"
add_blocked_by "$t44_num" "$t40_id"
add_blocked_by "$t44_num" "$t43_id"
echo "T-44 -> #$t44_num"
