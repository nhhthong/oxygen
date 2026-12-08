# T-62: PostgreSQL FK indexes and cursor-based task pagination

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.7
**Blocked by:** T-56
**Tracker:** https://github.com/nhhthong/oxygen/issues/149
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/task.ts, apps/api/src/tasks/tasks.service.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/api/test/tasks.spec.ts, apps/web/src/mocks/handlers/tasks.test.ts, apps/web/e2e/tasks.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- tasks.spec.ts`, `pnpm --filter @oxygen-pm/web test -- tasks.test.ts`, and `pnpm --filter @oxygen-pm/web e2e -- tasks.spec.ts` pass, proving FK indexes exist in Prisma schema, `GET /tasks` supports `cursor` + `limit` returning `nextCursor` across default and `sort=due` orderings, and web task lists load additional pages cleanly.
**Step:** close
**Base:** 3c56eb9
**Baseline:** green (API 12 files / 23 tests; Web 15 files / 78 tests)

**What to build:** Add missing PostgreSQL foreign-key indexes to the Prisma schema (`Task`, `TaskComment`, `TaskActivity`, `TaskAttachment`, `WorkspaceMember`, `ProjectMember`, `ApiToken`) and implement backward-compatible opaque cursor pagination (`cursor`, `limit`, `nextCursor`) on `GET /api/workspaces/:slug/tasks` across the shared Zod contract, NestJS API, MSW handlers, and web task list views ("Load more").

- [x] Prisma schema declares indexes on high-cardinality foreign keys and pagination sort columns (`Task(projectId, createdAt, id)`, `Task(statusId)`, `Task(assigneeId)`, `TaskComment(taskId)`, `TaskActivity(taskId)`, `TaskAttachment(taskId)`, `WorkspaceMember(userId)`, `ProjectMember(userId)`, `ApiToken(userId)`) and applies cleanly via `prisma db push`
- [x] `TaskListQuery` accepts optional `cursor` and `limit`, and `TaskList` returns optional `nextCursor` (preserving backward compatibility when `limit`/`cursor` are omitted)
- [x] Both NestJS `TasksService.listTasks` and MSW task list handler return deterministic, non-overlapping pages for default ordering and `sort=due` with filters applied
- [x] Web task list pages display a "Load more" control (`en`/`vi` i18n) when `nextCursor` is present and append the next page cleanly

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams:
- Prisma schema & PostgreSQL database (`prisma db push` + `prisma:generate` + `pg_indexes` inspection)
- Shared Zod contract (`packages/shared/src/task.ts`: `TaskListQuery`, `TaskList`, cursor encode/decode)
- NestJS HTTP API (`GET /api/workspaces/:slug/tasks` in `apps/api/test/tasks.spec.ts`)
- MSW HTTP handler (`GET /api/workspaces/:slug/tasks` in `apps/web/src/mocks/handlers/tasks.test.ts`)
- Web UI & i18n (`apps/web/e2e/tasks.spec.ts`, `apps/web/e2e/project.spec.ts`, `apps/web/messages/messages.test.ts`)
Baseline: `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` and `pnpm --filter @oxygen-pm/web test` at `3c56eb9`.

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Prisma FK and pagination indexes apply cleanly | schema/integration | `prisma db push` + `prisma:generate` + `pg_indexes` check in `apps/api/test/tasks.spec.ts` | Ticket T-62 criterion 1 (9 indexes across 7 models) |
| Backward-compatible `TaskListQuery` / `TaskList` and cursor codec | contract/integration | `apps/api/test/tasks.spec.ts` & `apps/web/src/mocks/handlers/tasks.test.ts` | Ticket T-62 criterion 2 & R14.7 |
| Deterministic non-overlapping cursor pages for default (`createdAt desc, id desc`) and `sort=due` (`dueDate asc nulls last, id asc`) with filters, plus 400 on malformed/mismatched cursor | integration | `apps/api/test/tasks.spec.ts` (Postgres) & `apps/web/src/mocks/handlers/tasks.test.ts` (MSW) | Ticket T-62 criterion 3 |
| Web `/[ws]/tasks` renders "Load more" (`en`/`vi`), appends pages without duplicates, hides button at end, and `/[ws]/projects/[key]` stays green | E2E + unit | `e2e/tasks.spec.ts`, `e2e/project.spec.ts`, `messages.test.ts` | Ticket T-62 criterion 4 (120 seeded tasks -> 50 + 50 + 20) |

Not applicable:
- Performance benchmark: no latency/throughput number specified in R14.7.

## Result

- **Goal:** Add PostgreSQL FK/pagination indexes in Prisma and backward-compatible opaque cursor pagination on `GET /api/workspaces/:slug/tasks` across shared contract, NestJS API, MSW mocks, and web task list views.
- **Changes:**
  - `apps/api/prisma/schema.prisma`: added 9 `@@index` declarations on `Task([projectId, createdAt, id])`, `Task([statusId])`, `Task([assigneeId])`, `TaskComment([taskId])`, `TaskActivity([taskId])`, `TaskAttachment([taskId])`, `WorkspaceMember([userId])`, `ProjectMember([userId])`, and `ApiToken([userId])`.
  - `packages/shared/src/task.ts`: added `cursor` to `TaskListQuery`, `nextCursor` to `TaskList`, and Web/Node-compatible base64url `encodeTaskCursor`/`decodeTaskCursor` for `{sort: 'default' | 'due', v, id}`.
  - `apps/api/src/tasks/tasks.service.ts` & `apps/web/src/mocks/handlers/tasks.ts`: implemented deterministic `createdAt desc, id desc` and `dueDate asc nulls last, id asc` cursor pagination with `limit + 1` lookahead, `400 invalid_request` on malformed/mismatched cursors, and full backward compatibility when `limit` is omitted.
  - `apps/web/src/api/tasks.ts`, `apps/web/src/app/[ws]/tasks/page.tsx`, `apps/web/src/app/[ws]/projects/[key]/page.tsx`, `apps/web/messages/{en,vi}.json`: added `useInfiniteTasks`, wired `PAGE_SIZE = 50` + localized "Load more" button on `/[ws]/tasks`, and wired `useInfiniteTasks` + conditional "Load more" in `/[ws]/projects/[key]` list view while keeping full project fetch for Kanban board.
- **Proof (VERIFIED):**
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api prisma:generate` -> exited 0 (`Your database is now in sync with your Prisma schema`, Prisma Client generated).
  - `pnpm lint` -> exited 0 (0 errors; 2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exited 0 (shared, api, web).
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` -> exited 0 (`12 passed (12)`, `24 passed (24)`).
  - `pnpm --filter @oxygen-pm/web test` -> exited 0 (`15 passed (15)`, `79 passed (79)`).
  - `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/tasks.spec.ts e2e/project.spec.ts` -> exited 0 (`13 passed`).
- **Review (`review-code`, 4 axes):**
  - **Standards & Spec:** Caught `useInfiniteTasks` query-key collision with `useTasks` and missing `limit: 50` on `ProjectPage` list view — fixed both (`['workspaces', slug, 'tasks', 'infinite', query]` and `view === 'board' ? {project: key} : {project: key, limit: 50}`).
  - **Impact:** Level 4 proof passed on real Postgres (real + able-to-fail on `NULLS LAST` cursor OR); Door: two-way.
  - **Adversary (Inputs & Data):** Found crafted base64url cursor with NUL byte `\u0000` in `id` triggering Postgres `22021` HTTP 500 — fixed by rejecting `\0` in `CursorId` (`packages/shared/src/task.ts`); re-verified all Adversary probes, Impact proof, API (24/24), Web (79/79), lint, and typecheck green.
- **Pre-existing failures:** none.
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact, Adversary Inputs & Data).
