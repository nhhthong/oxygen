# Spec: Oxygen v2 — Production Readiness & Advanced Project Management

Issue: `#140`

## Problem Statement

Oxygen delivers a working Phase 1 project management platform for humans and AI agents (workspaces, projects, task CRUD, Kanban board, dashboard, file attachments, MCP server, and AI chat), but two classes of gaps keep it from functioning as an advanced, production-ready project management system:

1. **Production & core workflow gaps** left open from Phase 1: projects cannot be edited, archived, or deleted; workflow statuses are fixed after project creation; member invitations and password reset have no email delivery or acceptance flow; realtime updates exist on the server but the web client never subscribes and proxy routes are incomplete; removing a member leaves orphaned task assignees; task lists lack pagination and key foreign-key indexes; and no E2E test exercises the web app against the real API.
2. **Advanced project management capabilities** expected by engineering and product teams: task hierarchies (subtasks), task dependencies (blocking/blocked-by), effort estimates and watchers, managed workspace labels and saved views, time-boxed Cycles (sprints) with burndown/velocity, a Timeline/Roadmap view, an in-app Notification Inbox, Private Projects with project-level permissions, and streaming/reliable AI workflows with expanded MCP tooling.

## Solution

Evolve Oxygen into an advanced, production-grade project management platform (v2) across five cohesive capability groups while preserving its open-source self-hostable footprint, Astryx design system, shared Zod contract, and human + AI-agent parity:

- **Production Readiness & Core Completeness (`R14`):** Full project lifecycle CRUD, customizable per-project workflow statuses, pluggable email delivery for workspace invitations and password reset, live realtime sync across clients, clean member-removal & Guest RBAC integrity, cursor pagination, database indexing, and a real-API E2E smoke suite.
- **Advanced Task & Work Modeling (`R15`):** Subtasks with progress rollup, acyclic task dependencies, estimates and watchers, comment edit/delete and attachment deletion, managed workspace labels, and saved filter views.
- **Planning & Roadmaps (`R16`):** Time-boxed Cycles (sprints) with task rollover, cycle burndown/velocity analytics, and a Timeline/Roadmap view across projects and cycles.
- **Collaboration & Access Control (`R17`):** In-app Notification Inbox with `@mentions`, watcher/assignment alerts, and realtime unread badges; plus Private Projects backed by the existing project-membership model.
- **AI & Agentic PM v2 (`R18`):** Immediate conversation persistence, graceful tool-loop continuation, SSE streaming responses, expanded MCP/assistant write tools covering v2 entities, and structured AI triage & sprint-digest actions.

## User Stories

### Phase 14 — Production Readiness & Core Completeness

- **R14.1.** As a Workspace Owner or Admin, I want to edit project details (name, description, status, color, lead, start/end dates) and archive or delete a project, so that I can manage the full project lifecycle without database intervention.
- **R14.2.** As a Workspace Owner or Admin, I want to create, rename, reorder, recategorize, and remove workflow statuses on a project (with safe task reassignment when deleting a status), so that each team can tailor its Kanban columns and workflow.
- **R14.3.** As a Workspace Owner or Admin, I want workspace invitations to send a real invite link via email and allow the recipient to accept and join the workspace, so that teams can onboard real collaborators.
- **R14.4.** As a user who forgot my password, I want to request a password-reset email and set a new password via a secure expiring token, so that I can recover my account without admin help.
- **R14.5.** As a workspace member collaborating with teammates or AI agents, I want the web app to receive live realtime updates over WebSockets (and reach both realtime and MCP endpoints cleanly behind the web proxy), so that boards, task lists, and task details stay in sync without manual reloads.
- **R14.6.** As a Workspace Owner or Admin, I want removing a member (or a member leaving) to cleanly unassign their tasks, and I want Guest read-only rules and workspace membership checks enforced consistently across both the API and mock handlers, so that workspace data and permissions never drift.
- **R14.7.** As a user in a large workspace, I want paginated task lists backed by indexed database queries and verified by a real-API end-to-end smoke suite, so that Oxygen stays fast at scale and regressions between web and API are caught in CI.

### Phase 15 — Advanced Task & Work Modeling

- **R15.1.** As a team member, I want to break a task into subtasks and see subtask completion progress on lists, Kanban cards, and task detail, so that complex deliverables can be tracked granularly.
- **R15.2.** As a team member, I want to link tasks with `blocks`, `blocked_by`, and `relates_to` relationships (rejecting circular blocking cycles) and see blocked indicators on the board and task detail, so that bottlenecks are visible before work starts.
- **R15.3.** As a team member, I want to set an effort estimate (points/hours) on tasks and watch/unwatch tasks (with auto-watch on create, assign, or comment), so that workload is measurable and stakeholders stay informed.
- **R15.4.** As a comment author or Workspace Owner/Admin, I want to edit or delete comments and delete individual task attachments (cleaning up stored files), so that mistakes or sensitive uploads can be corrected cleanly.
- **R15.5.** As a workspace member, I want managed workspace labels (with name and color) and saved filter/sort/group views, so that recurring triage queues and categorization stay consistent across projects.

### Phase 16 — Planning: Cycles (Sprints) & Timeline

- **R16.1.** As a project lead or member, I want to create and manage time-boxed Cycles (Upcoming, Active, Completed) per project, assign tasks to a cycle, and roll over incomplete tasks to the next cycle or backlog on completion, so that teams can execute in iterative sprints.
- **R16.2.** As a project lead, I want to view cycle progress, burndown/scope charts, and completion velocity, so that I can spot scope creep and forecast delivery accurately.
- **R16.3.** As a project lead or stakeholder, I want a Timeline/Roadmap view (`?view=timeline`) showing projects, cycles, and tasks plotted by start and due dates, so that schedules and overlaps are easy to inspect.

### Phase 17 — Collaboration: Inbox & Private Projects

- **R17.1.** As a workspace member, I want an in-app Notification Inbox (`/[ws]/inbox`) with unread counts and realtime delivery for assignments, `@mentions` in comments, watched-task updates, and AI-agent actions on my tasks, so that I never miss actionable changes.
- **R17.2.** As a Workspace Owner or Admin, I want to mark projects as `private` and manage project-level membership so that non-members cannot view or mutate private project data across the web UI, REST API, Dashboard, MCP server, AI chat, or realtime events.

### Phase 18 — AI & Agentic PM v2

- **R18.1.** As a user chatting with the in-app AI Assistant, I want my message and conversation persisted immediately, responses streamed live, and tool-loop limits handled with a clear continuation prompt instead of a bare `"Done."`, so that long multi-tool workflows feel responsive and never lose context.
- **R18.2.** As an AI agent or assistant user, I want MCP and in-app Assistant tools extended to manage projects, subtasks, dependencies, cycles, and task deletion (respecting role and private-project permissions and logged as `via agent`), so that agents have full PM parity with humans.
- **R18.3.** As a team member, I want one-click AI Triage (suggesting priority, labels, assignee, and subtasks) and AI Cycle/Project Digest actions in the UI, so that routine planning and status reporting take seconds.

## Implementation Decisions

- **Testing & integration seams (ASK under empowerment):**
  - `ASK: Should v2 extend the existing three seams — (1) shared Zod contract + NestJS HTTP/WebSocket integration tests against PostgreSQL, (2) MSW + Vitest unit/component tests, and (3) Playwright E2E — plus one new real-API Playwright smoke seam for R14.7, rather than introducing separate microservice or mocking frameworks? -> Yes; keep existing seams and add one real-API Playwright smoke suite.`
  - All new API payloads, query parameters, realtime event envelopes, and MCP tool inputs/outputs are defined first as Zod schemas in the shared contract package and validated at both NestJS boundaries and MSW handlers (`R14.1`–`R18.3`).
- **Concurrency & data-integrity invariants (`R14.1`, `R14.2`, `R14.6`, `R15.1`, `R15.2`, `R15.4`):**
  - Concurrent task, subtask, attachment, and status mutations acquire row-level locks (`FOR UPDATE`) inside Prisma transactions to prevent lost updates and orphaned storage objects.
  - Deleting a project, task, or individual attachment propagates storage-deletion failures and logs/surfaces cleanup errors rather than swallowing them silently.
  - Dependency creation runs a graph reachability check inside a transaction to reject cycles in `blocks`/`blocked_by` edges (`R15.2`).
- **Pluggable email transport (`R14.3`, `R14.4`):**
  - Introduce a single `MailService` provider interface behind NestJS DI (mirroring the `StorageService` provider pattern) with a zero-config console/log driver for local self-host and an SMTP driver enabled via environment variables, so self-hosting requires no mandatory third-party SaaS.
- **Realtime & proxy seam (`R14.5`, `R17.1`, `R17.2`):**
  - Proxy `/socket.io` and `/mcp` cleanly through the web server configuration alongside `/api`.
  - Subscribe to workspace-scoped and project-scoped socket.io rooms in the web app shell, invalidating affected TanStack Query keys on inbound domain events; private-project events emit only to authorized project-member rooms (`R17.2`).
- **Pagination & indexing (`R14.7`):**
  - Add opaque cursor-based pagination (`cursor`, `limit`, `nextCursor`) to task list endpoints while keeping backward-compatible defaults for existing clients; add Prisma schema indexes on high-cardinality foreign keys and query predicates.
- **Domain model extensions (`R15.1`–`R17.2`):**
  - Extend the Prisma schema incrementally with: `Task.parentId` (nullable self-relation), `Task.estimate`, `TaskDependency`, `TaskWatcher`, `WorkspaceLabel` (with join table migrating string labels), `SavedView`, `Cycle` (linked to `Project` and `Task.cycleId`), `Notification`, and `Project.visibility` (`workspace` | `private`) utilizing the existing `ProjectMember` table.
- **Authorization consistency (`R14.1`, `R14.2`, `R14.6`, `R15.4`, `R17.2`):**
  - Centralize role and project-visibility predicates in the shared package (following `canDeleteTask`) so NestJS guards/services, MCP tools, AI assistant tools, and web UI controls enforce identical rules. Non-members of a workspace or private project receive `404` to avoid existence leaks.
- **UI & Design System (`R14.1`–`R18.3`):**
  - Build all new views (Inbox, Cycles, Timeline, Status/Label settings, Subtasks/Dependencies panels) strictly with `@astryxdesign/core` components, `@astryxdesign/charts` for burndown/velocity, and `next-intl` (`en` and `vi` parity). No Tailwind CSS or raw hex values.
- **AI streaming & reliability (`R18.1`–`R18.3`):**
  - Persist the conversation and user message before starting the LLM call; stream assistant tokens and tool-call status events over SSE; when the tool-call iteration cap is reached, return a structured continuation response instead of a silent `"Done."`.

## Testing Decisions

- **Behavior-focused verification:** Test external behavior across HTTP contracts, PostgreSQL state transitions, WebSocket events, MCP tool invocations, and rendered UI flows — never internal private helper methods.
- **Modules under test:**
  - **Shared contract:** Zod schema validation and permission predicate unit tests (prior art: existing Vitest tests in the shared package and web mock handler tests).
  - **Backend API (NestJS + PostgreSQL):** Supertest integration suites covering project CRUD, status reordering/reassignment, invite/reset token lifecycle, member removal unassignment, cursor pagination, subtask rollup, cycle detection on task dependencies, private-project `404` isolation across REST/Dashboard/MCP/WebSockets, notification fan-out, and SSE assistant streaming (prior art: existing `apps/api/test/*.spec.ts` suites running against PostgreSQL).
  - **Frontend Web (Vitest + MSW + Playwright):** MSW handler contract tests (including workspace membership & Guest RBAC parity) and Playwright E2E specs in both `en`/`vi` and light/dark modes for project settings, status editor, subtasks/dependencies, cycles, timeline, inbox, and AI triage (prior art: `apps/web/e2e/*.spec.ts`).
  - **Real-API E2E smoke (`R14.7`):** A dedicated Playwright smoke suite running the built web app against the live NestJS + PostgreSQL API (no MSW) covering auth, project creation, task CRUD, realtime sync across two browser contexts, and MCP token round-trip.

## Open Points

- **O-1 (Email transport default):** Should self-hosted deployments ship with an SMTP driver (`SMTP_URL`) + console fallback only, or also include a first-class HTTP API adapter (e.g., Resend) in v2? — **Owed by:** repository owner, **since:** 2026-12-07. **Needed before:** `R14.3`, `R14.4`.
- **O-2 (Private project admin override):** Should Workspace Admins automatically have access to all `private` projects, or should only Workspace Owners have implicit override while Admins require explicit `ProjectMember` membership? — **Owed by:** repository owner, **since:** 2026-12-07. **Needed before:** `R17.2`.
- **O-3 (Subtask nesting depth):** Should subtasks be strictly 1 level deep (Task → Subtask, simpler board/progress rollup) or support arbitrary recursive nesting? — **Owed by:** repository owner, **since:** 2026-12-07. **Needed before:** `R15.1`.

## Out of Scope

- Cloud multi-tenant SaaS billing, subscription tiers, or pricing page.
- Native mobile apps (iOS / Android) or desktop Electron wrapper.
- Third-party bidirectional sync integrations (GitHub Issues sync, Jira import/export, Slack bot, Google Calendar sync) — reserved for a future Integrations epic.
- Enterprise SSO/SAML, SCIM provisioning, and audit-log SIEM export.
- Custom arbitrary user-defined fields (EAV/JSON custom field builder) beyond the structured Task fields defined in `R15`.

## Further Notes

- This spec supersedes the Phase 1 `## Open follow-ups` list in `.work/spec-index.md` by turning every non-security follow-up into explicit, testable requirements (`R14.3`–`R14.7`, `R18.1`).
- Security findings noted as withheld from public tracking in `.work/spec-index.md` remain tracked privately and are not enumerated here.
- Recommended epic slicing order for `/plan-tickets`: `R14` (Core & Prod Readiness) → `R15` (Advanced Tasks) → `R17` (Inbox & Private Projects) → `R16` (Cycles & Timeline) → `R18` (AI & Agentic PM v2).
