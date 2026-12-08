# T-61: Realtime live sync in web shell and `/mcp` Next.js proxy

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.5
**Blocked by:** T-58, T-60
**Tracker:** https://github.com/nhhthong/oxygen/issues/148
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/projects/projects.service.ts, apps/web/next.config.ts, apps/web/src/api/realtime.ts, apps/web/src/components/shell/AppFrame.tsx, apps/api/test/realtime.spec.ts, apps/web/src/api/realtime.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- realtime.spec.ts`, `pnpm --filter @oxygen-pm/web test -- realtime.test.ts`, and `pnpm typecheck` pass, proving `RealtimeGateway` emits task and project lifecycle events, `AppFrame` subscribes via `useWorkspaceRealtime` to invalidate queries live, and Next.js rewrites `/mcp`, `/mcp/:path*`, and `/socket.io/:path*` to `API_URL`.
**Step:** close
**Base:** bc5dd8e
**Baseline:** green (API 12/12 files, 22/22 tests; Web 14/14 files, 73/73 tests)

**What to build:** Complete end-to-end realtime sync and reverse proxy wiring: emit `task:deleted`, `project:created`, `project:updated`, and `project:deleted` events from the API to workspace rooms, mount `useWorkspaceRealtime` in `AppFrame` so lists, boards, dashboard, and projects stay live without manual reloads, and proxy `/mcp` + `/mcp/:path*` alongside `/socket.io/:path*` in Next.js config.

- [x] `RealtimeGateway` emits `task:deleted`, `project:created`, `project:updated`, and `project:deleted` to the workspace room when tasks or projects change
- [x] `AppFrame` mounts `useWorkspaceRealtime(ws)` and invalidates affected TanStack Query caches (tasks, projects, dashboard) on inbound events without refetching a just-deleted detail route into a 404 loop
- [x] `apps/web/next.config.ts` rewrites `/mcp`, `/mcp/:path*`, and `/socket.io/:path*` to `API_URL` when real-API mode is enabled
- [x] Unit/integration tests verify both API event emission and web socket subscription/query invalidation

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams:
- NestJS HTTP + Socket.IO gateway (`apps/api/test/realtime.spec.ts`) — observes room auth/isolation and lifecycle events emitted after real PostgreSQL transactions commit.
- Web realtime subscription boundary (`connectWorkspaceRealtime` in `apps/web/src/api/realtime.ts` tested by `apps/web/src/api/realtime.test.ts`) — observes connection gating, room join, TanStack `QueryClient` invalidation/cancellation, and disconnect on cleanup.
- Next.js config rewrites (`apps/web/next.config.ts`) + workspace `pnpm typecheck` / `pnpm lint`.
Baseline: `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test && pnpm --filter @oxygen-pm/web test`

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| `task:deleted`, `project:created`, `project:updated` (metadata + status mutations), `project:deleted` emitted to workspace members and not outsiders | integration | `pnpm --filter @oxygen-pm/api test -- realtime.spec.ts` | Ticket T-61 criteria 1 & 4, R14.5 |
| `connectWorkspaceRealtime` skips when mocking enabled, connects & joins room when disabled, invalidates tasks/dashboard/projects/home on task events, invalidates workspace on project events, cancels & marks deleted detail stale with `refetchType: 'none'` on `task:deleted`/`project:deleted`, disconnects on cleanup | unit | `pnpm --filter @oxygen-pm/web test -- realtime.test.ts` | Ticket T-61 criteria 2 & 4, `tasks.ts`/`projects.ts` query keys |
| `AppFrame` mounts `useWorkspaceRealtime(ws)` and `next.config.ts` rewrites `/mcp`, `/mcp/:path*`, `/socket.io/:path*` | static / config | `pnpm typecheck && pnpm lint` + `next.config.ts` rewrites | Ticket T-61 criteria 2 & 3 |

Not applicable:
- e2e: real-API multi-tab Playwright smoke is scoped to R14.7 (separate ticket); T-61 proof is API integration + web unit + typecheck/lint.

## Result

- **Goal:** Keep web clients live-synced across task and project lifecycle changes without 404 refetch loops on deleted details, and proxy `/mcp` alongside `/api` and `/socket.io` in Next.js.
- **What changed:**
  - `apps/api/src/realtime/realtime.gateway.ts`: widened `emitWorkspaceEvent` with `WorkspaceRealtimeEvent` covering `task:deleted`, `project:created`, `project:updated`, and `project:deleted`.
  - `apps/api/src/tasks/tasks.service.ts`: emitted `task:deleted` (`{key}`) post-commit in `deleteTask`.
  - `apps/api/src/projects/projects.service.ts`: injected `@Optional() RealtimeGateway` (already provided globally via `@Global() RealtimeModule`) and emitted `project:created`, `project:updated` (metadata + status create/update/reorder/delete), and `project:deleted` (`{key}`) post-commit.
  - `apps/web/src/api/realtime.ts`: extracted `connectWorkspaceRealtime`, handled all 7 task/project events, invalidated `tasks`/`dashboard`/`projects`/`home` on task events and `workspaces` on project events, and cancelled + invalidated deleted task/project detail queries with `refetchType: 'none'` before list invalidation.
  - `apps/web/src/components/shell/AppFrame.tsx`: mounted `useWorkspaceRealtime(ws)`.
  - `apps/web/next.config.ts`: added `/mcp` and `/mcp/:path*` rewrites to `${apiUrl}`.
  - `apps/api/test/realtime.spec.ts` & `apps/web/src/api/realtime.test.ts`: added API integration and web unit tests.
- **Proof:**
  - `pnpm lint` -> exit 0 (0 errors; 2 pre-existing unused-var warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck` -> exit 0 (`packages/shared`, `apps/api`, `apps/web`).
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` -> exit 0 (`Test Files 12 passed (12)`, `Tests 23 passed (23)`).
  - `pnpm --filter @oxygen-pm/web test` -> exit 0 (`Test Files 15 passed (15)`, `Tests 78 passed (78)`).
- **Review (`review-code`, 3 axes):**
  - **Standards:** 0 hard violations; 1 warning (`Proxy Proof` in `realtime.test.ts` — behavior additionally proven at Level 4 with real `QueryObserver`s in Impact proof) and 1 nit noted.
  - **Spec:** 0 critical; 1 warning (shared Zod realtime event schemas deferred to `R17.1`/`R17.2` when notification & private-project events are added).
  - **Impact:** Level 4 proof passed with real `QueryObserver`s (real + able-to-fail); caught missing `'mcp'` in `RESERVED_SLUGS` — fixed in `packages/shared/src/workspace.ts`; Door: two-way.
- **Verdict:** VERIFIED
- **Pre-existing failures:** none (2 pre-existing lint warnings in `apps/web/src/mocks/handlers/tokens.ts`).
- **Applied:** `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards, Spec, Impact).
