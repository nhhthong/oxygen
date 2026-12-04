# T-37: Tasks CRUD, atomic keys, bulk update, comments, and activity

**Tracker:** https://github.com/nhhthong/oxygen/issues/87
**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-36 (#86)
**Status:** in-review
**New infrastructure:** none
**Files:** packages/shared/src/task.ts, apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/projects/projects.service.ts, apps/api/src/tasks/tasks.module.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/projects.spec.ts, apps/api/test/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves sequential `OXY-N` key generation, filtering/sorting, bulk `PATCH /tasks`, single-task update/comment, `TaskActivity` logging, and non-member `404`
**Step:** deliver
**Base:** aaa0ddd
**Baseline:** green

**What to build:** Full PostgreSQL persistence for tasks, labels, comments, and `TaskActivity` with atomic per-project `KEY-N` sequence generation, list filtering/sorting, bulk updates, and task detail endpoints.

- [x] `Task`, `TaskComment`, and `TaskActivity` Prisma models are migrated with atomic per-project sequence counter
- [x] `POST /api/workspaces/:slug/tasks` generates sequential `KEY-N` keys safely under concurrent requests and records creation activity
- [x] `GET /api/workspaces/:slug/tasks` supports status, priority, assignee, label, project, and search filters; `PATCH /tasks` supports bulk status/assignee updates
- [x] `GET /api/workspaces/:slug/tasks/:key`, `PATCH /tasks/:key`, and `POST /tasks/:key/comments` return `TaskDetail`/`Task`/`TaskComment` with comments and activity; non-members get `404`

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `POST/GET/PATCH /api/workspaces/:slug/tasks`, `GET/PATCH /api/workspaces/:slug/tasks/:key`, `POST /api/workspaces/:slug/tasks/:key/comments`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `aaa0ddd`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Concurrent task creation -> atomic `OXY-1..3` | integration | `tasks.spec.ts` | `mocks/handlers/tasks.ts` |
| Bulk update, status/project/priority/search filters, `TaskDetail` + activity | integration | `tasks.spec.ts` | `packages/shared/src/task.ts` |
| Empty `assigneeId` 400, concurrent `bulkUpdate`+`updateTask`, non-member `404` | integration | `tasks.spec.ts` | `WorkspaceMemberGuard` |

## Result

- **Goal & change:** Added `Task`, `TaskComment`, `TaskActivity` Prisma models, `TasksModule` (atomic `nextTaskSeq` key generation, list filters `project`/`assignee`/`status`/`priority`/`label`/`search`/`sort`/`limit`, bulk & single updates, comments, activity), real `progress`/`openTasks` in `ProjectsService`, and shared `UpdateTaskRequest`/`CreateCommentRequest` in `packages/shared`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 5 passed (5), Tests 9 passed (9)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed: rejected `assigneeId: ""` in `assertAssignee`, locked `Task` rows with `ORDER BY id FOR UPDATE` in `bulkUpdate` & `updateTask` to prevent duplicate activity under concurrent writes, added `priority`/`label`/`search` filters, moved `UpdateTaskRequest`/`CreateCommentRequest` to `packages/shared`, and updated `projects.spec.ts` cleanup order.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
