# Oxygen: spec index

Source: `docs/DECISIONS.md` (indexed 2026-12-03); R13.x from the owner request of 2026-12-07; R14.x–R18.x from `#140` / `.work/spec-v2-advanced-pm.md` (2026-12-07).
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
| R13.1 | Task CRUD, create a task from the web app | ✅ |
| R13.2 | Task CRUD, read in lists, board and task detail | ✅ |
| R13.3 | Task CRUD, update fields, comments, attachments, board moves | ✅ |
| R13.4 | Task CRUD, delete a task from the web app | ✅ D-11 |
| R14.1 | v2 (`#140`), Project edit, archive, and delete (Owner/Admin) | ✅ |
| R14.2 | v2 (`#140`), Custom per-project workflow statuses CRUD & reorder | ✅ |
| R14.3 | v2 (`#140`), Real workspace email invites & token acceptance flow | ✅ D-12 |
| R14.4 | v2 (`#140`), Real password reset via expiring email token | ✅ D-12 |
| R14.5 | v2 (`#140`), Realtime live sync in web + `/socket.io` & `/mcp` proxy | ✅ |
| R14.6 | v2 (`#140`), Member removal unassigns tasks; Guest & MSW membership parity | ✅ |
| R14.7 | v2 (`#140`), Cursor pagination, FK indexes, real-API Playwright E2E smoke | ✅ |
| R15.1 | v2 (`#140`), Subtasks (parent-child hierarchy & progress rollup) | ✅ D-14 |
| R15.2 | v2 (`#140`), Task dependencies (`blocks`/`blocked_by`/`relates_to`, acyclic) | ✅ |
| R15.3 | v2 (`#140`), Effort estimates & task watchers | ✅ |
| R15.4 | v2 (`#140`), Comment edit/delete & individual attachment delete | ✅ |
| R15.5 | v2 (`#140`), Managed workspace labels & saved filter views | ✅ |
| R16.1 | v2 (`#140`), Cycles (sprints) lifecycle, assignment & rollover | ✅ |
| R16.2 | v2 (`#140`), Cycle burndown/scope & velocity analytics | ✅ |
| R16.3 | v2 (`#140`), Timeline / Roadmap view (`?view=timeline`) | ✅ |
| R17.1 | v2 (`#140`), In-app Notification Inbox (`/[ws]/inbox`) & `@mentions` | ✅ |
| R17.2 | v2 (`#140`), Private projects & `ProjectMember` access control | ✅ D-13 |
| R18.1 | v2 (`#140`), AI Assistant immediate persistence, SSE streaming & tool-loop handling | ✅ |
| R18.2 | v2 (`#140`), Expanded MCP & Assistant tools for v2 entities | ✅ |
| R18.3 | v2 (`#140`), AI Triage & Cycle/Project Digest UI actions | ✅ |

## Epics
- public-and-auth: R0.1–R0.6, R4.1, R5.1–R5.3, R11.2. Cut: epic #3, tickets #4–#11. T-1 (#4): monorepo, Astryx hero, i18n, CI smoke. T-2 (#5): forgot-password on zod contract, MSW, TanStack Query. T-3 (#6): workspace home placeholder, slug rules. T-4 (#7): login with login-split, mocked session. T-5 (#8): sign up with verify-email state. T-6 (#9): onboarding step 1 creates the workspace. T-7 (#10): invites, Get started, en/vi journey. T-8 (#11): landing sections, language switch. Done.
- app-shell-home: R3.1–R3.3, R6.1, R6.2 (+ R11.1, R1.3 first needed by Home). Cut: epic #21, tickets #22–#24. T-9 (#22): side-nav shell, ⌘K palette, session guard, logout. T-10 (#23): Task schema, faker seed, chat landing with my tasks. T-11 (#24): chat conversation, history sidebar, mocked replies. Done.
- work-tracking: R1.1–R1.4, R3.3 quick create, R8.1, R8.2, R9.1–R9.7 (R11.1 seed and R1.3 Task schema arrive with T-10). Cut: epic #30, tickets #31–#42 (two-way: ran). Done.
- insights: R7.1–R7.3. Cut: epic #54, tickets #55–#58 (two-way: skipped, 4 tickets, no named system or reshaped data). T-24 (#55): status chart, charts library by prototype. T-25 (#56): stat cards, range. T-26 (#57): project progress, workload. T-27 (#58): recent activity. Done.
- settings: R10.1, R10.2. Cut: T-28..T-32 (#63). T-28 API tokens create, copy once, revoke. T-29 workspace LLM key, masked. T-30 MCP connection guide. T-31 profile name. T-32 members, roles, invites. Two-way: skipped, 5 tickets, UI-only mock, no named system. Done.
- backend: R0.7–R0.10, R2.1, R2.2. Cut: epic #82, tickets #83–#94 (two-way: ran). T-33 (#83)..T-44 (#94). Done.
- ui-polish: R12.1–R12.6 (from `#114` / `.work/spec-ui-polish.md`). Cut: epic #115, tickets #116–#121 (two-way: ran). T-45 (#116)..T-50 (#121). Done.
- task-crud: R13.1–R13.4. Cut: epic #130, T-51 (#131)..T-55 (#135) (two-way: ran). T-51..T-55 done. Done.
- v2-core-readiness: R14.1, R14.2, R14.5, R14.6, R14.7. Cut: epic #142, T-56 (#143)..T-63 (#150) (two-way: ran). T-56 (#143): member removal unassigns tasks, Guest & MSW RBAC parity. T-57 (#144): project edit & archive across API, MSW, UI. T-58 (#145): project delete with storage cleanup & confirmation UI. T-59 (#146): custom per-project workflow statuses CRUD & reorder. T-60 (#147): delete custom status with atomic task reassignment. T-61 (#148): realtime live sync in web shell & `/mcp` proxy. T-62 (#149): PostgreSQL FK indexes & cursor-based task pagination. T-63 (#150): real-API Playwright E2E smoke suite & CI wiring. Done.
- v2-mail-auth: R14.3, R14.4 (`D-12`). Cut: epic #161, T-64 (#162)..T-66 (#164) (two-way: skipped, 3 tickets, single MailService infrastructure). T-64 (#162): MailService (`SMTP_URL` + console fallback) & real password reset flow. T-65 (#163): workspace invite tokens, email delivery & accept API/MSW. T-66 (#164): `/invite/[token]` page & safe `?next=` auth redirects. Done.
- v2-advanced-tasks: R15.1–R15.5 (`D-14`). Cut: epic #169, T-67 (#170)..T-71 (#174) (two-way: skipped, 5 tickets, direct extensions on existing Task/Project/Workspace modules). T-67 (#170): comment edit/delete & individual attachment delete. T-68 (#171): effort estimates & task watchers. T-69 (#172): 1-level subtasks & progress rollup. T-70 (#173): acyclic task dependencies. T-71 (#174): managed workspace labels & saved filter views. Done.
- v2-collaboration: R17.1–R17.2 (`D-13`). Cut: epic #185, T-72 (#181)..T-75 (#184) (two-way: skipped, 4 tickets, direct extensions on ProjectMember, RealtimeGateway, and AppShell). T-72 (#181): private projects, ProjectMember CRUD & REST/MSW isolation. T-73 (#182): private project isolation across Dashboard, MCP, Chat, Realtime & Web UI. T-74 (#183): Notification Inbox backend, `@mentions`, fan-out & realtime delivery. T-75 (#184): Notification Inbox UI (`/[ws]/inbox`) & sidebar unread badge. Done.
- v2-planning: R16.1–R16.3. Cut: epic #191, T-76 (#188)..T-78 (#190) (two-way: skipped, 3 tickets, direct extensions on Project/Task and `@astryxdesign/charts`). T-76 (#188): Cycles (Sprints) lifecycle, task assignment & rollover. T-77 (#189): Cycle progress, burndown/scope & velocity analytics. T-78 (#190): Timeline / Roadmap view (`?view=timeline`). Done.
- v2-ai-agents: R18.1–R18.3. not cut.

## Decisions
- D-1: Settings phase 1 includes profile and members as UI only (routes vs Phase 1 UI list differed).
- D-12: Email transport uses `SMTP_URL` + console fallback in `MailService` and Mailpit for testing (HTTP providers like Resend later).
- D-13: Private projects (`R17.2`) allow implicit override only for Workspace Owners; Admins require explicit `ProjectMember` membership.
- D-14: Subtasks (`R15.1`) are strictly 1 level deep (`Task -> Subtask`).

## Infrastructure
| Component | First needed by | Status |
|---|---|---|
| pnpm workspace + Next.js + Astryx | R0.3, R0.4 | built by T-1 |
| `next-intl` | R0.2 | built by T-1 |
| GitHub Actions + Playwright | R0.6 | built by T-1 |
| zod + TanStack Query + MSW + seeded faker | R0.5, R11.1 | built by T-2; faker seed by T-10 |
| `@astryxdesign/charts` (canary; Recharts fallback) | R7.2 | built by T-24: `0.7.17-canary.g4493a3c` (D-5) |
| NestJS, PostgreSQL, Prisma | R0.7 | built by T-33; schema applied with `prisma db push`, no migrations |
| Better Auth | R0.7, R5.1 | built by T-33, T-34 |
| File storage | R0.8, R9.6 | S3-compatible built by T-39; local disk default built by T-51 |
| socket.io gateway | R0.9, R14.5 | built by T-40; web subscription wired by T-61 |
| docker-compose | R0.10 | built by T-44 |
| MCP server | R2.1, R18.2 | built by T-41; v2 tools planned in R18.2 |
| `MailService` (`SMTP_URL` + console fallback; Mailpit for test) | R14.3, R14.4 | built by T-64 |

## Out of scope
- Cloud multi-tenant SaaS billing, pricing page, and hosted cloud tiers.
- Native mobile apps (iOS/Android) and desktop wrapper.
- Third-party bidirectional sync (GitHub Issues, Jira, Slack, Google Calendar).
- Enterprise SSO/SAML, SCIM, SIEM audit export.
- Arbitrary custom EAV/JSON fields beyond structured Task fields in R15.
- Coverage target.

## Open follow-ups
- Phase 1 non-security follow-ups (invites, `/mcp` & `/socket.io` proxy + web realtime, forgot password, assistant persistence & tool loop, member removal unassignment, MSW membership checks, real-API E2E, task paging & FK indexes) are now captured in `#140` (`R14.3`–`R14.7`, `R18.1`).
- Security findings from the 2026-12-07 review remain withheld from this public repository.
