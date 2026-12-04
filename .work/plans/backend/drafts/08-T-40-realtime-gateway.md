# T-40: Realtime socket.io gateway for task and comment events

**Type:** feature
**Parent:** backend
**Requirements:** R0.9
**Blocked by:** T-37
**Status:** ready
**New infrastructure:** socket.io gateway
**Files:** apps/api/src/realtime/realtime.module.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/realtime.spec.ts, apps/web/src/api/realtime.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` connects an authenticated `socket.io` client to `workspace:<slug>`, rejects non-members, and receives live events when a task or comment is created or updated
**Step:**
**Base:**
**Baseline:**

**What to build:** A NestJS `socket.io` WebSocket gateway authenticating Better Auth session cookies on handshake, scoping connections to `workspace:<slug>` rooms after membership verification, and broadcasting live task and comment updates to `apps/web`.

- [ ] `RealtimeGateway` authenticates Better Auth session cookies on WebSocket handshake and rejects unauthenticated connections
- [ ] Joining `workspace:<slug>` verifies workspace membership and denies non-members
- [ ] Task creation, updates, bulk updates, and comments emit scoped events to `workspace:<slug>`
- [ ] `apps/web` realtime client subscribes to workspace room events and invalidates TanStack Query task caches

## Test plan (added by /dev:implement-ticket)

## Result
