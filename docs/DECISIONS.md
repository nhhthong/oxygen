# Oxygen: settled decisions (phase 1 grill)

## Product
- Name: **Oxygen**. Open-source project management for humans and AI agents. License: MIT.
- Shopify also uses "Oxygen": scope npm packages as `@oxygen-pm/*`.
- UI language: English by default, Vietnamese included, via `next-intl`.

## Stack
- pnpm monorepo at the repo root: `apps/web`, `apps/api`, `packages/shared`.
- Frontend: Next.js App Router + Astryx (beta, pinned exact version; `swizzle` for deep changes), `theme-neutral`, light/dark following system.
- Backend: NestJS, PostgreSQL + Prisma, Better Auth (prototype NestJS integration first).
- Contract: zod schemas in `packages/shared`; typed fetch client + TanStack Query; MSW uses the same schemas; API validates with them.
- Files: presigned upload, 25 MB limit. Storage is a provider behind `StorageService` (`apps/api/src/files/storage.ts`): local disk by default, S3-compatible only with `STORAGE_DRIVER=s3`. Self-host needs no object storage service.
- Realtime: NestJS WebSocket gateway (socket.io), backend phase.
- Deploy: docker-compose (web, api, postgres). Cloud later.
- CI: GitHub Actions running lint, typecheck, Vitest, Playwright smoke (each page loads, no console errors). No coverage target.

## Domain
- User → Workspace → Project → Task. Workspace roles: Owner, Admin, Member, Guest; every member sees every project. Keep a project-member table for later private projects.
- Members: Owners and Admins invite, change roles and remove; everyone else sees the list and may leave. Only an Owner grants or changes the Owner role, and a workspace always keeps at least one Owner. A non-member gets 404, like an unknown workspace.
- Project: name, key (task prefix), icon/color, description, lead, members, status (Active/Paused/Completed/Archived), start/end date.
- Task: key (`OXY-123`), title, rich-text description, status, priority (None/Low/Medium/High/Urgent), one assignee, due date, labels, creator, timestamps. Later: subtasks, estimate, watchers.
- Statuses defined per project; new projects get Backlog, Todo, In Progress, In Review, Done, Canceled.
  - Each status has a category (backlog, unstarted, started, done, canceled); "open" means not done and not canceled.

## AI
- MCP server in the API: Streamable HTTP at `/mcp`, personal API tokens.
  - Read tools: `list_projects`, `list_tasks`, `get_task`, `search`.
  - Write tools: `create_task`, `update_task`, `assign`, `comment`.
  - The agent has its token owner's permissions. Every write is logged and labelled "via agent".
- AI chat: in-app assistant using the same tools as MCP. Each workspace brings its own LLM key (Anthropic or OpenAI-compatible).
  - Only workspace Owners and Admins save, replace or remove the LLM key; every member sees it masked (last 4 characters). An OpenAI-compatible base URL must be https, or http to localhost only.

## OAuth
- GitHub and Google buttons call Better Auth `POST /api/auth/sign-in/social`. A provider without credentials answers 404 and the UI says it is not set up.
- Both outcomes return to `/login`: `?oauth=1` routes to the first workspace or onboarding, `?error=` shows a message.
- An email that already has a password account is not linked to OAuth while its email is unverified (Better Auth default): otherwise someone could pre-register a victim's email.

## Assistant models
- The workspace may name a model; empty uses the provider default (`claude-sonnet-5-5`, `gpt-4o-mini`, or `deepseek-flash` for `api.deepseek.com`).
- DeepSeek runs with thinking disabled: thinking with tools requires every `reasoning_content` back, and history stores text only.

## Task editing
- Task detail and the Kanban board save through the API (this replaces the phase 1 "UI only" limit).

## Routes
```
/                          landing
/login  /signup  /forgot-password
/onboarding                create workspace → invite members (skippable)
/[ws]/home                 AI chat home
/[ws]/dashboard
/[ws]/projects
/[ws]/projects/[key]       List / Kanban (?view=board)
/[ws]/tasks                all tasks, includes "My tasks" view
/[ws]/tasks/[OXY-123]      task detail (drawer from lists, page on direct URL)
/[ws]/settings/...         profile, members, API tokens, MCP, LLM key
```

## Phase 1 UI
- Shell: `shell-side-nav`.
  - Sidebar: workspace switcher, Home, Dashboard, Projects (pinned list), Tasks, Settings.
  - Top bar: ⌘K `CommandPalette`, quick create, avatar.
- Landing: hero, screenshot, features (Kanban, Tasks, MCP, AI Chat), self-host with Docker, GitHub CTA, footer. No pricing page.
- Auth: `login-split` with email/password and GitHub and Google buttons. Sign-up flow: verify-email screen, then a 2-step onboarding, then Home with a sample project.
- Home:
  - Before any chat: `ai-chat-landing` with a large prompt box, suggested prompts and my 5 nearest-due tasks.
  - After the first message: `ai-chat` with a conversation-history sidebar.
  - Responses are mocked.
- Dashboard:
  - 4 stat cards: open, overdue, done in 7 days, active projects.
  - Tasks by status, progress per project, workload per person, recent activity.
  - Range: 7, 30 or 90 days.
  - Charts: `@astryxdesign/charts` (canary). Fall back to Recharts if it fails a prototype.
    - Prototype passed (D-5): pinned `0.7.17-canary.g4493a3c`, the last canary before core 0.7.17; its exact canary peer on core only warns.
- Projects: table by default, grid toggle.
  - Columns: name, lead, progress %, open tasks, status, end date.
  - Status filter. "New project" opens a dialog.
- Tasks: `table-filter` + `table-grouped`.
  - Columns: key, title, status, priority, assignee, labels, due date, project (workspace view only).
  - Filter by status, priority, assignee, label, project. Group by status, assignee or priority.
  - Sort, search, bulk change of status or assignee.
- Kanban: `kanban-board`; drag and drop in the UI only, nothing saved.
- Task detail: `work-item-detail`.
  - Left column: description, attachments (`FileInput`), comments and activity.
  - Right column: properties.
- Settings: API token create/revoke, MCP connection guide, LLM key.
- Mock data: fixed seeded faker set (1 workspace, 8 people, 4 projects, ~120 tasks with comments and activity). MSW keeps state in memory.

## Phase 1 order (one verifiable commit each)
1. Monorepo skeleton, Astryx, theme, i18n, CI.
2. zod contract, mock data, MSW.
3. Landing.
4. Auth and onboarding.
5. App shell and Home (AI chat).
6. Dashboard.
7. Projects list.
8. Tasks list and Kanban.
9. Task detail.
10. Settings, MCP tokens, LLM key.

## Task deletion (T-54, D-11)

- Owners and Admins delete any task; a Member only a task they created; a Guest none.
- Deletion is permanent: no restore, no bulk delete.

## v2 Settled Decisions (`#140`, D-12..D-14)

- **Email (`D-12`, `R14.3`, `R14.4`):** `MailService` uses `SMTP_URL` with console fallback; **Mailpit** is used for local/CI email testing; HTTP API providers (e.g., Resend) will be added later.
- **Private projects (`D-13`, `R17.2`):** Only Workspace Owners have implicit access to all `private` projects; Workspace Admins require explicit `ProjectMember` membership.
- **Subtasks (`D-14`, `R15.1`):** Strictly 1 level deep (`Task → Subtask`).
