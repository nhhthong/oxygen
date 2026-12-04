# T-40: Realtime socket.io gateway for task and comment events

**Tracker:** https://github.com/nhhthong/oxygen/issues/90
**Type:** feature
**Parent:** backend
**Requirements:** R0.9
**Blocked by:** T-37 (#87)
**Status:** in-review
**New infrastructure:** socket.io gateway
**Files:** apps/api/package.json, apps/api/src/app.module.ts, apps/api/src/realtime/realtime.module.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/workspaces/workspaces.service.ts, apps/api/test/realtime.spec.ts, apps/web/package.json, apps/web/next.config.ts, apps/web/src/api/realtime.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` connects an authenticated `socket.io` client to `workspace:<slug>`, rejects non-members, and receives live events when a task or comment is created or updated
**Step:** deliver
**Base:** 58dbaae
**Baseline:** green

**What to build:** A NestJS `socket.io` WebSocket gateway authenticating Better Auth session cookies on handshake, scoping connections to `workspace:<slug>` rooms after membership verification, and broadcasting live task and comment updates to `apps/web`.

- [x] `RealtimeGateway` authenticates Better Auth session cookies on WebSocket handshake and rejects unauthenticated connections
- [x] Joining `workspace:<slug>` verifies workspace membership and denies non-members
- [x] Task creation, updates, bulk updates, and comments emit scoped events to `workspace:<id>`
- [x] `apps/web` realtime client subscribes to workspace room events and invalidates TanStack Query task caches

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: Socket.IO `/socket.io` handshake, `workspace:join`, `task:created`, `task:updated`, `task:commented`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `58dbaae`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Unauthenticated handshake reject & non-member `workspace:join` reject | integration | `realtime.spec.ts` | `R0.9`, `WorkspaceMemberGuard` |
| Member receives `task:created`, `task:updated` (single + bulk), `task:commented` | integration | `realtime.spec.ts` | `R0.9` |

## Result

- **Goal & change:** Added `RealtimeModule` (`RealtimeGateway` with Socket.IO handshake auth middleware, membership-checked `workspace:join`, `evictUserFromWorkspace`), wired `TasksService` & `WorkspacesService`, added `/socket.io/*` rewrite in `next.config.ts`, and `useWorkspaceRealtime` in `apps/web/src/api/realtime.ts`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" S3_ENDPOINT="http://localhost:8333" pnpm --filter @oxygen-pm/api test` -> `Test Files 8 passed (8), Tests 12 passed (12)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed all 3 Adversary findings: moved auth into `server.use(...)` middleware (eliminates `workspace:join` race), evicted user sockets on `WorkspacesService.removeMember`, validated `typeof slug === 'string'`, and added `/socket.io/:path*` rewrite in `next.config.ts`.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
