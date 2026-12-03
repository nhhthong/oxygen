# Brief: epic work-tracking

## Goal
Users browse and manage work in the workspace: a Projects list (table/grid, filter, New project dialog), a project page with List and Kanban views, an all-tasks view with filters, grouping, sorting, search and bulk edits, and a task detail (drawer from lists, page on direct URL). All UI-only on the MSW mock API; nothing persists past a reload.

## Requirements (source: docs/DECISIONS.md; index: .work/spec-index.md; all ✅)
- R1.1 Domain: User → Workspace → Project → Task; roles Owner/Admin/Member/Guest; every member sees every project; keep a project-member table for later private projects.
- R1.2 Project fields: name, key (task prefix), icon/color, description, lead, members, status (Active/Paused/Completed/Archived), start/end date.
- R1.3 Task fields: key (OXY-123), title, rich-text description, status, priority (None/Low/Medium/High/Urgent), one assignee, due date, labels, creator, timestamps. (Already in packages/shared/src/task.ts.)
- R1.4 Statuses per project; new projects get Backlog, Todo, In Progress, In Review, Done, Canceled. (Default set exists; each status has a category; "open" = not done/canceled; D-4.)
- R3.3 (deferred part) Top bar quick create: create a task from anywhere (T-9 left it to task creation in this epic).
- R8.1 Projects (/[ws]/projects): table by default with grid toggle; columns name, lead, progress %, open tasks, status, end date.
- R8.2 Projects: status filter; "New project" opens a dialog.
- R9.1 Tasks table columns: key, title, status, priority, assignee, labels, due date, project (workspace view only).
- R9.2 Tasks: filter by status, priority, assignee, label, project; group by status, assignee or priority; sort, search. Templates: table-filter + table-grouped.
- R9.3 Tasks: bulk change of status or assignee.
- R9.4 Route /[ws]/tasks: all tasks, includes a "My tasks" view.
- R9.5 Kanban: kanban-board template; drag and drop in the UI only, nothing saved; /[ws]/projects/[key]?view=board.
- R9.6 Task detail: work-item-detail template; left column description, attachments (FileInput), comments and activity; right column properties.
- R9.7 Route /[ws]/tasks/[OXY-123]: task detail as a drawer from lists, page on direct URL.

## Binding decisions and notes
- CLAUDE.md: Astryx component/template before custom (look up props with `pnpm --filter @oxygen-pm/web exec astryx component <Name>`); zod in packages/shared is the single source of truth; every user-visible string via next-intl (en + vi, key-parity test); prove it runs (lint, typecheck, Vitest, Playwright with zero console errors); one verifiable step per commit; pin versions.
- Delivery: PR into main, PR cap ~400 changed lines excluding lockfiles/generated files.
- D-1: settings scope (not this epic). D-2: workspace slug rules. D-3: mock session id persisted in sessionStorage (e2e helper `signIn(page)`). D-4: task status embedded {id,name,category}; faker seed with dates as offsets from today.
- N-1: Astryx CommandPalette needs ArrowDown before Enter.
- Out of scope: real backend, persistence, file upload to storage (attachments are UI only), subtasks/estimate/watchers, private projects.

## Code map (apps/web unless noted)
- packages/shared/src: auth, errors, project (Project {id,key,name,status} only: lead, members, icon/color, description, dates still missing), workspace, session, invite, task (Task, TaskStatus, DEFAULT_TASK_STATUSES, isOpenStatus, TaskPriority, TaskKey, TaskComment, TaskActivity, TaskListQuery {assignee,status: open|all, sort: due, limit}, TaskList), chat. Vitest per module.
- src/mocks: db.ts (in-memory, built from seed.ts: 8 users, 1 workspace acme, 4 projects OXY/MOB/API/GS, 120 tasks, comments, activity; conversations, messages), handlers/{auth,workspaces,tasks,chat}.ts. Existing endpoints: GET /api/workspaces/:slug (WorkspaceHome {workspace, projects}), POST /api/workspaces, POST /api/workspaces/:slug/invites, GET /api/workspaces/:slug/tasks (assignee/status/sort/limit), conversations endpoints. No users/members endpoint yet; Session has user + workspaces only.
- src/api: client.ts (apiRequest validates with a zod response schema, ApiError), auth, workspaces (useWorkspaceHome), tasks (useTasks), chat. TanStack Query, retry off.
- Routes: src/app/[ws]/layout.tsx (session guard + AppFrame shell with SideNav projects list and ⌘K palette), [ws]/home (chat), placeholders at [ws]/dashboard, [ws]/projects, [ws]/projects/[key], [ws]/tasks, [ws]/settings (PlaceholderPage component).
- e2e (Playwright, `pnpm e2e` builds and starts on :3100): fixtures.ts fails on console errors (per-spec allowedConsoleError RegExp), helpers.ts signIn/signUpToOnboarding; specs smoke, landing, login, signup, forgot-password, onboarding, journey, shell, home, chat.
- Astryx 0.7.17 page templates available (`node_modules/.pnpm/@astryxdesign+cli@0.7.17_@astryxdesign+core@0.7.17_@stylexjs+stylex@0.19.2_react-dom@19.3.1_react@19.3.1__react@19.3.1_/node_modules/@astryxdesign/cli/assets/templates/pages`): table, table-filter, table-grouped, table-page, kanban-board, work-item-detail, detail-page, dashboard*, settings*, ... Use `astryx template` / read the template page.tsx before building.
- Commands: pnpm lint, pnpm typecheck, pnpm test, pnpm e2e (repo root).

## Constraints
- Vertical slices: shared schema → MSW handler → API hook → UI → tests; each ticket demoable alone, one session, under the PR cap.
- No tests-only or ADR-only ticket; fold small chores of one kind together.
- Infrastructure arrives with the first ticket that needs it.
- Spec Infrastructure table: nothing new expected for this epic (charts belong to insights).
