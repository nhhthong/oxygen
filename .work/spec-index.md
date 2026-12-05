# Oxygen: spec index

Source: `docs/DECISIONS.md`, kept unchanged. Indexed on 2026-12-03.
Markers: ✅ decided · ⚠️ open · ❌ blocked by an outside party.

## Requirements
| ID | Where in the source | Status |
|---|---|---|
| R0.1 | Product, name, MIT license, `@oxygen-pm/*` scope | ✅ |
| R0.2 | Product, UI language en default + vi via `next-intl` | ✅ |
| R0.3 | Stack, pnpm monorepo `apps/web`, `apps/api`, `packages/shared` | ✅ |
| R0.4 | Stack, Next.js App Router + Astryx pinned, `theme-neutral`, light/dark by system | ✅ |
| R0.5 | Stack, contract: zod in `packages/shared`, fetch client + TanStack Query, MSW on same schemas | ✅ |
| R0.6 | Stack, CI: lint, typecheck, Vitest, Playwright smoke | ✅ |
| R0.7 | Stack, backend NestJS + PostgreSQL + Prisma + Better Auth (backend phase) | ✅ |
| R0.8 | Stack, files S3-compatible/MinIO, presigned upload, 25 MB (backend phase) | ✅ |
| R0.9 | Stack, realtime socket.io gateway (backend phase) | ✅ |
| R0.10 | Stack, deploy docker-compose (backend phase) | ✅ |
| R1.1 | Domain, User → Workspace → Project → Task; workspace roles; project-member table | ✅ |
| R1.2 | Domain, Project fields | ✅ |
| R1.3 | Domain, Task fields, `OXY-123` key, one assignee | ✅ |
| R1.4 | Domain, per-project statuses with default set | ✅ |
| R2.1 | AI, MCP server `/mcp`, read and write tools, "via agent" log (backend phase) | ✅ |
| R2.2 | AI, in-app assistant on MCP tools, workspace LLM key (backend phase) | ✅ |
| R3.1 | Routes, full route table | ✅ |
| R3.2 | Phase 1 UI, shell `shell-side-nav`: sidebar items | ✅ |
| R3.3 | Phase 1 UI, top bar: ⌘K `CommandPalette`, quick create, avatar | ✅ |
| R4.1 | Phase 1 UI, Landing sections, no pricing | ✅ |
| R5.1 | Phase 1 UI, Auth `login-split`, email/password + GitHub/Google buttons | ✅ |
| R5.2 | Routes, `/forgot-password` | ✅ |
| R5.3 | Phase 1 UI, sign-up → verify-email screen → 2-step onboarding → Home with sample project | ✅ |
| R6.1 | Phase 1 UI, Home before chat: `ai-chat-landing`, suggested prompts, my 5 nearest-due tasks | ✅ |
| R6.2 | Phase 1 UI, Home after first message: `ai-chat` + history sidebar, mocked replies | ✅ |
| R7.1 | Phase 1 UI, Dashboard 4 stat cards | ✅ |
| R7.2 | Phase 1 UI, Dashboard charts: by status, per project, per person, activity | ✅ |
| R7.3 | Phase 1 UI, Dashboard range 7/30/90 days | ✅ |
| R8.1 | Phase 1 UI, Projects table + grid toggle, columns | ✅ |
| R8.2 | Phase 1 UI, Projects status filter, "New project" dialog | ✅ |
| R9.1 | Phase 1 UI, Tasks table columns (project column in workspace view only) | ✅ |
| R9.2 | Phase 1 UI, Tasks filter, group, sort, search | ✅ |
| R9.3 | Phase 1 UI, Tasks bulk status/assignee change | ✅ |
| R9.4 | Routes, `/[ws]/tasks` "My tasks" view | ✅ |
| R9.5 | Phase 1 UI, Kanban `kanban-board`, UI-only drag and drop, `?view=board` | ✅ |
| R9.6 | Phase 1 UI, Task detail `work-item-detail`: description, attachments, comments, activity, properties | ✅ |
| R9.7 | Routes, task detail as drawer from lists, page on direct URL | ✅ |
| R10.1 | Phase 1 UI, Settings: API tokens, MCP guide, LLM key | ✅ D-1 |
| R10.2 | Routes, Settings: profile, members | ✅ D-1 |
| R11.1 | Phase 1 UI, Mock data: seeded set, in-memory MSW state | ✅ |
| R11.2 | Phase 1 order, 10 steps, one verifiable commit each | ✅ |
| R12.1 | UI polish (`#114`), Landing real screenshot, equal edges, subtle motion | ✅ |
| R12.2 | UI polish (`#114`), Tuned Astryx theme (Light & Dark) | ✅ |
| R12.3 | UI polish (`#114`), Dashboard heading consistency & empty/loading states | ✅ |
| R12.4 | UI polish (`#114`), Kanban `Escape` drag cancellation | ✅ |
| R12.5 | UI polish (`#114`), Demo seed "Getting started" status consistency | ✅ |
| R12.6 | UI polish (`#114`), Cross-app spacing, focus rings, 375px/1280px Light/Dark | ✅ |

## Epics
- public-and-auth: R0.1–R0.6, R4.1, R5.1–R5.3, R11.2. Cut: epic #3, tickets #4–#11. T-1 (#4): monorepo, Astryx hero, i18n, CI smoke. T-2 (#5): forgot-password on zod contract, MSW, TanStack Query. T-3 (#6): workspace home placeholder, slug rules. T-4 (#7): login with login-split, mocked session. T-5 (#8): sign up with verify-email state. T-6 (#9): onboarding step 1 creates the workspace. T-7 (#10): invites, Get started, en/vi journey. T-8 (#11): landing sections, language switch. Done.
- app-shell-home: R3.1–R3.3, R6.1, R6.2 (+ R11.1, R1.3 first needed by Home). Cut: epic #21, tickets #22–#24. T-9 (#22): side-nav shell, ⌘K palette, session guard, logout. T-10 (#23): Task schema, faker seed, chat landing with my tasks. T-11 (#24): chat conversation, history sidebar, mocked replies.
- work-tracking: R1.1–R1.4, R3.3 quick create, R8.1, R8.2, R9.1–R9.7 (R11.1 seed and R1.3 Task schema arrive with T-10). Cut: epic #30, tickets #31–#42 (two-way: ran).
- insights: R7.1–R7.3. Cut: epic #54, tickets #55–#58 (two-way: skipped, 4 tickets, no named system or reshaped data). T-24 (#55): status chart, charts library by prototype. T-25 (#56): stat cards, range. T-26 (#57): project progress, workload. T-27 (#58): recent activity.
- settings: R10.1, R10.2. Cut: T-28..T-32 (#63). T-28 API tokens create, copy once, revoke. T-29 workspace LLM key, masked. T-30 MCP connection guide. T-31 profile name. T-32 members, roles, invites. Two-way: skipped, 5 tickets, UI-only mock, no named system.
- backend: R0.7–R0.10, R2.1, R2.2. Cut: epic #82, tickets #83–#94 (two-way: ran). T-33 (#83)..T-44 (#94). Done.
- ui-polish: R12.1–R12.6 (from `#114` / `.work/spec-ui-polish.md`). Cut: epic #115, tickets #116–#121 (two-way: ran). T-45 (#116)..T-50 (#121).

## Decisions
- D-1: Settings phase 1 includes profile and members as UI only (routes vs Phase 1 UI list differed).

## Infrastructure
| Component | First needed by | Status |
|---|---|---|
| pnpm workspace + Next.js + Astryx | R0.3, R0.4 | built by T-1 |
| `next-intl` | R0.2 | built by T-1 |
| GitHub Actions + Playwright | R0.6 | built by T-1 |
| zod + TanStack Query + MSW + seeded faker | R0.5, R11.1 | built by T-2; faker seed by T-10 |
| `@astryxdesign/charts` (canary; Recharts fallback) | R7.2 | built by T-24: `0.7.17-canary.g4493a3c` (D-5) |
| NestJS, PostgreSQL, Prisma | R0.7 | backend phase |
| Better Auth | R0.7, R5.1 | backend phase; prototype NestJS integration first |
| S3/MinIO | R0.8, R9.6 | backend phase |
| socket.io gateway | R0.9 | backend phase |
| docker-compose | R0.10 | backend phase |
| MCP server | R2.1 | backend phase |

## Out of scope
- Phase 1: real backend, persistence, realtime, file upload to storage, real LLM replies, MCP server (UI for tokens/guide only).
- Pricing page; cloud hosting.
- Task subtasks, estimate, watchers.
- Private projects and project-level permissions.
- Coverage target.

## Open follow-ups (phase 1 left as is)
- Mock handlers for project, task, dashboard and workspace-home do not check workspace membership; the API must enforce it everywhere (T-32).
- Kanban: Escape does not cancel a drag in progress (T-17).
- Seed: "Getting started" is Completed while its tasks are 7 % done (T-21).
- Landing: replace `public/landing/screenshot.svg` with a real capture (T-8).
- Dashboard: chart titles and the progress card heading differ in style (T-26).
