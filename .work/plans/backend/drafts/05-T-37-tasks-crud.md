# T-37: Tasks CRUD, atomic keys, bulk update, comments, and activity

**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-36
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, apps/api/src/tasks/tasks.module.ts, apps/api/src/tasks/tasks.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` proves sequential `OXY-N` key generation, filtering/sorting, bulk `PATCH /tasks`, single-task update/comment, `TaskActivity` logging, and non-member `404`
**Step:**
**Base:**
**Baseline:**

**What to build:** Full PostgreSQL persistence for tasks, labels, comments, and `TaskActivity` with atomic per-project `KEY-N` sequence generation, list filtering/sorting, bulk updates, and task detail endpoints.

- [ ] `Task`, `TaskComment`, and `TaskActivity` Prisma models are migrated with atomic per-project sequence counter
- [ ] `POST /api/workspaces/:slug/tasks` generates sequential `KEY-N` keys safely under concurrent requests and records creation activity
- [ ] `GET /api/workspaces/:slug/tasks` supports status, priority, assignee, label, project, and search filters; `PATCH /tasks` supports bulk status/assignee updates
- [ ] `GET /api/workspaces/:slug/tasks/:key`, `PATCH /tasks/:key`, and `POST /tasks/:key/comments` return `TaskDetail` with comments and activity; non-members get `404`

## Test plan (added by /dev:implement-ticket)

## Result
