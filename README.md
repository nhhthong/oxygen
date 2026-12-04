# Oxygen

Open-source project management for humans and AI agents.

![Oxygen landing page](docs/images/landing.jpg)

> **Status: phase 1, front-end only.** The UI runs on in-memory mock data, so a page reload resets it. The NestJS and PostgreSQL backend comes next.

## Features

- **Projects and tasks:** list and Kanban board, filters, grouping, bulk edit, quick create, `⌘K` palette.
- **Dashboard:** open and overdue counts, tasks by status, progress per project, workload per person, recent activity.
- **AI agents:** connection guide for MCP, personal API tokens, a workspace LLM key, and a chat on Home (replies are mocked for now).
- **Workspaces:** members with roles (Owner, Admin, Member, Guest), invites, profile.
- **Interface:** English and Vietnamese, light and dark.

![Kanban board](docs/images/board.jpg)

![Dashboard](docs/images/dashboard.jpg)

## Quick start

Needs Node.js 22.13 or later and [pnpm](https://pnpm.io) 10.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000> and log in with `ada@oxygen.dev` and `oxygen-demo`.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Start the web app |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm test` | Run unit tests (Vitest) |
| `pnpm e2e` | Build, start and test the web app (Playwright) |

## Project layout

```
apps/web         Next.js app (App Router)
packages/shared  zod schemas shared by the UI, the mocks and the future API
docs             Decisions and agent workflow notes
```

## Built with

Next.js 16, React 19, [Astryx](https://github.com/meta/astryx) design system, next-intl, TanStack Query, MSW, zod, Vitest, Playwright.

## Roadmap

- Backend: NestJS, PostgreSQL, authentication.
- Writing comments, file attachments and real-time updates.
- A real MCP server and in-app assistant.
- Docker Compose for self-hosting.

Settled design choices are in [docs/DECISIONS.md](docs/DECISIONS.md).

## License

[MIT](LICENSE)
