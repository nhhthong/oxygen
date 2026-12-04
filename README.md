<p align="center">
  <a href="#quick-start">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
      <img src="docs/brand/logo-light.svg" alt="Oxygen" width="320">
    </picture>
  </a>
</p>

<p align="center"><b>Open-source project management for humans and AI agents</b></p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> •
  <a href="#features"><b>Features</b></a> •
  <a href="docs/DECISIONS.md"><b>Decisions</b></a> •
  <a href="#roadmap"><b>Roadmap</b></a> •
  <a href="LICENSE"><b>License</b></a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/status-phase%201%20%C2%B7%20front--end-orange" alt="Phase 1, front-end only">
</p>

<p align="center">
  <img src="docs/images/landing.jpg" alt="Oxygen landing page" width="100%">
</p>

> **Phase 1: front-end only.** The UI runs on in-memory mock data, so a reload resets it. The NestJS and PostgreSQL backend is next.

## Features

- **Projects and tasks:** list and Kanban board, filters, grouping, bulk edit, quick create, `⌘K` palette.
- **Dashboard:** open and overdue counts, status chart, progress per project, workload, recent activity.
- **AI agents:** MCP connection guide, personal API tokens, workspace LLM key, chat on Home (mocked replies).
- **Workspaces:** members with roles (Owner, Admin, Member, Guest), invites, profile.
- **Interface:** English and Vietnamese, light and dark.

<table>
  <tr>
    <td width="50%"><img src="docs/images/board.jpg" alt="Kanban board"></td>
    <td width="50%"><img src="docs/images/dashboard.jpg" alt="Dashboard"></td>
  </tr>
  <tr>
    <td align="center"><sub>Kanban board</sub></td>
    <td align="center"><sub>Dashboard</sub></td>
  </tr>
</table>

## Quick start

Needs Node.js 22.13+ and [pnpm](https://pnpm.io) 10.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000> and log in with `ada@oxygen.dev` / `oxygen-demo`.

| Command | What it does |
|---|---|
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm e2e` | Build, start and test the web app (Playwright) |

## Layout

```
apps/web         Next.js app (App Router)
packages/shared  zod schemas shared by the UI, the mocks and the future API
docs             Decisions and agent workflow notes
```

Built with Next.js 16, React 19, [Astryx](https://github.com/meta/astryx), next-intl, TanStack Query, MSW, zod, Vitest and Playwright.

## Roadmap

- Backend: NestJS, PostgreSQL, authentication.
- Comments, file attachments, real-time updates.
- A real MCP server and in-app assistant.
- Docker Compose for self-hosting.

## License

[MIT](LICENSE)
