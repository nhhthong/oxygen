# T-62: PostgreSQL FK indexes and cursor-based task pagination

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.7
**Blocked by:** T-56
**Tracker:** https://github.com/nhhthong/oxygen/issues/149
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.service.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/tasks.spec.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/e2e/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- tasks.spec.ts` pass, proving FK indexes exist in Prisma schema, `GET /tasks` supports `cursor` + `limit` returning `nextCursor` across default and `sort=due` orderings, and web task lists load additional pages cleanly.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add missing PostgreSQL foreign-key indexes to the Prisma schema (`Task`, `TaskComment`, `TaskActivity`, `TaskAttachment`, `WorkspaceMember`, `ProjectMember`, `ApiToken`) and implement backward-compatible opaque cursor pagination (`cursor`, `limit`, `nextCursor`) on `GET /api/workspaces/:slug/tasks` across the shared Zod contract, NestJS API, MSW handlers, and web task list views ("Load more").

- [ ] Prisma schema declares indexes on high-cardinality foreign keys and pagination sort columns (`Task(projectId, createdAt, id)`, `Task(statusId)`, `Task(assigneeId)`, `TaskComment(taskId)`, `TaskActivity(taskId)`, `TaskAttachment(taskId)`, `WorkspaceMember(userId)`, `ProjectMember(userId)`, `ApiToken(userId)`) and applies cleanly via `prisma db push`
- [ ] `TaskListQuery` accepts optional `cursor` and `limit`, and `TaskList` returns optional `nextCursor` (preserving backward compatibility when `limit`/`cursor` are omitted)
- [ ] Both NestJS `TasksService.listTasks` and MSW task list handler return deterministic, non-overlapping pages for default ordering and `sort=due` with filters applied
- [ ] Web task list pages display a "Load more" control (`en`/`vi` i18n) when `nextCursor` is present and append the next page cleanly

## Test plan (added by /dev:implement-ticket)

## Result
