<p align="center">
  <a href="#quick-start">
    <img src="docs/brand/logo-dark.svg" alt="Oxygen" width="320">
  </a>
</p>

<p align="center"><b>Open-source project management for humans and AI agents</b></p>

<p align="center">
  <a href="#features"><b>Features</b></a> •
  <a href="#quick-start"><b>Quick start</b></a> •
  <a href="#development"><b>Development</b></a> •
  <a href="docs/DECISIONS.md"><b>Decisions</b></a> •
  <a href="LICENSE"><b>License</b></a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/stack-Next.js%20%C2%B7%20NestJS%20%C2%B7%20PostgreSQL-0ea5e9" alt="Next.js, NestJS, PostgreSQL">
  <img src="https://img.shields.io/badge/MCP-Streamable%20HTTP-10b981" alt="MCP Streamable HTTP">
</p>

<p align="center">
  <img src="docs/images/landing.jpg" alt="Oxygen landing page" width="100%">
</p>

Oxygen is a self-hosted project management platform built for teams and AI coding agents. Humans work in a Next.js web app with real-time updates, while agents connect over Streamable HTTP MCP or an in-app workspace assistant.

## Features

- **Workspaces and access control:** Multi-workspace support with role-based permissions (`OWNER`, `ADMIN`, `MEMBER`, `GUEST`), email invites, Better Auth sessions, and optional GitHub or Google OAuth.
- **Projects and tasks:** Table and Kanban board views, filters, grouping, bulk updates, comments, file attachments (local disk or S3-compatible storage), quick create, and a `⌘K` command palette.
- **Activity audit:** Every task mutation records an activity entry and marks agent-initiated changes with `viaAgent`.
- **Dashboard:** Open and overdue counts, status breakdown, per-project progress, workload, and recent activity across 7, 30, or 90 days.
- **Real-time updates:** Socket.IO room broadcasts push task and comment changes to connected workspace members.
- **MCP server (`/mcp`):** Streamable HTTP endpoint authenticated with personal API tokens (`/api/tokens`), exposing 8 workspace tools (`list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign_task`, `comment_task`).
- **In-app AI assistant:** Home chat backed by the workspace's encrypted LLM key (Anthropic, OpenAI, or OpenAI-compatible) and the same 8 workspace tools.
- **Interface:** English and Vietnamese locales, light and dark themes.

<table>
  <tr>
    <td width="50%"><img src="docs/images/home.jpg" alt="Home AI assistant"></td>
    <td width="50%"><img src="docs/images/dashboard.jpg" alt="Dashboard"></td>
  </tr>
  <tr>
    <td align="center"><sub>Home AI assistant</sub></td>
    <td align="center"><sub>Dashboard</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/board.jpg" alt="Kanban board"></td>
    <td width="50%"><img src="docs/images/tasks.jpg" alt="Task list"></td>
  </tr>
  <tr>
    <td align="center"><sub>Kanban board</sub></td>
    <td align="center"><sub>Task list</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/task-detail.jpg" alt="Task detail drawer"></td>
    <td width="50%"><img src="docs/images/mcp-settings.jpg" alt="MCP server setup"></td>
  </tr>
  <tr>
    <td align="center"><sub>Task detail drawer</sub></td>
    <td align="center"><sub>MCP server setup</sub></td>
  </tr>
</table>

## Quick start

### Run with Docker Compose

Requires Docker and Docker Compose.

1. Copy the example environment file and replace the production secrets (`BETTER_AUTH_SECRET`, `LLM_ENCRYPTION_KEY`, and database credentials):

   ```bash
   cp .env.example .env
   ```

2. Build and start `web`, `api`, and `postgres`:

   ```bash
   docker compose up -d --build
   ```

3. Open <http://localhost:3000>. `web` proxies `/api/*` and `/socket.io/*` to `api` (`http://api:3001`), and `api` runs `prisma db push` on startup.

## Development

Requires Node.js 22.13+ and [pnpm](https://pnpm.io) 10.

### Option 1: Front-end with MSW mocks

Run the UI against in-memory mock data without a database:

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000> and sign in with `ada@oxygen.dev` / `oxygen-demo`.

### Option 2: Full stack locally

Start PostgreSQL (`5432`), then configure `.env` from [`.env.example`](.env.example).

```bash
pnpm install
pnpm --filter @oxygen-pm/api prisma:generate
pnpm --filter @oxygen-pm/api prisma:push
pnpm --filter @oxygen-pm/api dev
```

In a second terminal, start the web app with mocks disabled:

```bash
NEXT_PUBLIC_API_MOCKING=disabled pnpm --filter @oxygen-pm/web dev
```

### Verification commands

| Command | What it does |
|---|---|
| `pnpm lint` | Lint all packages (`tsc --noEmit` and ESLint) |
| `pnpm typecheck` | Type-check all packages |
| `pnpm test` | Run unit and API integration tests (Vitest) |
| `pnpm e2e` | Build, start, and test the web app (Playwright) |
| `pnpm build` | Build all packages |

API integration tests require `DATABASE_URL` and `S3_ENDPOINT` (for example `postgresql://oxygen:oxygen@localhost:5432/oxygen` and `http://localhost:8333`). The S3 test needs an S3-compatible server there, such as `docker run -p 8333:8333 chrislusf/seaweedfs server -s3 -s3.port=8333`.

## Repository layout

```text
apps/web         Next.js 16 (App Router, React 19, Astryx, TanStack Query, next-intl, MSW)
apps/api         NestJS 11 (Prisma 6, PostgreSQL, Better Auth, Socket.IO, S3, MCP SDK)
packages/shared  Zod schemas and TypeScript contracts shared by apps/web and apps/api
docs             Architecture decisions (docs/DECISIONS.md) and agent workflow docs
```

## Configuration

See [`.env.example`](.env.example) for all supported environment variables:

- **Database:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`
- **Auth:** `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, and optional `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **AI keys:** `LLM_ENCRYPTION_KEY` (required when `NODE_ENV=production`)
- **Attachment storage:** local disk by default (`STORAGE_LOCAL_DIR`); `STORAGE_DRIVER=s3` uses `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`
- **Ports:** `API_PORT` (`3001`), `WEB_PORT` (`3000`), `POSTGRES_PORT` (`5432`)

## License

[MIT](LICENSE)
