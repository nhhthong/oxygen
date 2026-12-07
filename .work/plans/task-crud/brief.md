# Brief: epic task-crud

## Goal
A person can create, read, update and delete a task from the web app, against the real API and database.

## Requirements (source: owner request "cho phép CRUD task", 2026-12-07)
| ID | Requirement | Status |
|---|---|---|
| R13.1 | Create a task from the web app | ✅ |
| R13.2 | Read tasks: lists, board, task detail | ✅ |
| R13.3 | Update a task: title, description, status, priority, assignee, due date, labels; comments; attachments; board moves are saved | ✅ |
| R13.4 | Delete a task from the web app | ✅ |

## Decisions that bind it
- `docs/DECISIONS.md`: task fields (R1.3); workspace roles Owner, Admin, Member, Guest; per-project statuses; zod schemas in `packages/shared` are the only contract (API validates, MSW mocks use them); Astryx components first; all user strings through `next-intl` (en, vi); a non-member gets 404.
- MCP and the assistant expose a fixed tool list (`list_projects`, `list_tasks`, `get_task`, `search`, `create_task`, `update_task`, `assign`, `comment`). There is no delete tool.
- Attachments: `StorageService` (`apps/api/src/files/storage.ts`), local disk by default; it has `delete(objectKey)`.
- The source says nothing about: who may delete, hard or soft delete, bulk delete. Decide these and say what you assume.
- No decision defines what a Guest may write. Today the API lets a Guest create and update.

## Code map (state of the working tree on 2026-12-07)
- API `apps/api/src/tasks/`: controller has `POST`, `PATCH` (bulk status/assignee), `GET`, `GET :key`, `PATCH :key`, `POST :key/comments`. No delete route, no delete service method.
- `TasksService.createTask` allocates keys from `Project.nextTaskSeq`, so a number is never reused.
- Prisma: `TaskComment`, `TaskActivity`, `TaskAttachment` cascade on task delete. Stored attachment bytes are not removed by the database.
- Guards: `common/workspace-member.guard.ts` has `RequireWorkspaceRoles(...)`.
- Realtime: `emitWorkspaceEvent` knows `task:created | task:updated | task:commented`. The web never subscribes (`useWorkspaceRealtime` has no caller).
- Web create: `components/shell/QuickCreateTask.tsx` (top bar and command palette): project, title, priority, assignee. It preselects the first open project, not the one being viewed. Then it opens the new task.
- Web read: `app/[ws]/tasks/page.tsx` (table, filters, grouping, bulk status/assignee), `app/[ws]/projects/[key]/page.tsx` (list, board), `components/tasks/TaskDetail.tsx` (page and drawer).
- Web update: `TaskDetail.tsx`, `KanbanBoard.tsx`, `api/tasks.ts` (`useUpdateTask`, `useAddComment`, `useUploadAttachment`).
- Mocks: `apps/web/src/mocks/handlers/tasks.ts` mirrors every task endpoint above.
- **Update (R13.3) is written but not committed.** It sits uncommitted on `main` together with unrelated uncommitted work (OAuth sign-in, storage providers, LLM model setting). All of it passes `pnpm lint`, `typecheck`, `test` and `e2e` (72 passed) and runs in Docker.

## Test commands
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` (Playwright builds the web app with MSW mocks; no e2e runs against the real API).
- API tests: `apps/api/test/*.spec.ts`, need `DATABASE_URL`; the S3 spec needs `S3_ENDPOINT`.

## Constraints
- Vertical slices: each ticket crosses every layer it needs (schema, API, UI, tests), is verifiable alone and fits one session. No "write tests only" ticket.
- Delivery by PR into `main`, Conventional Commits, PR size cap about 400 changed lines (lockfiles and generated files excluded).
- Riskiest unknown first. Infrastructure arrives with the first ticket that needs it.
