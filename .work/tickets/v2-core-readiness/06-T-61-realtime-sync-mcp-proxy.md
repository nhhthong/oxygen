# T-61: Realtime live sync in web shell and `/mcp` Next.js proxy

**Type:** feature
**Parent:** v2-core-readiness
**Requirements:** R14.5
**Blocked by:** T-58, T-60
**Tracker:** https://github.com/nhhthong/oxygen/issues/148
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/projects/projects.module.ts, apps/api/src/projects/projects.service.ts, apps/web/next.config.ts, apps/web/src/api/realtime.ts, apps/web/src/components/shell/AppFrame.tsx, apps/api/test/realtime.spec.ts, apps/web/src/api/realtime.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- realtime.spec.ts`, `pnpm --filter @oxygen-pm/web test -- realtime.test.ts`, and `pnpm typecheck` pass, proving `RealtimeGateway` emits task and project lifecycle events, `AppFrame` subscribes via `useWorkspaceRealtime` to invalidate queries live, and Next.js rewrites `/mcp`, `/mcp/:path*`, and `/socket.io/:path*` to `API_URL`.
**Step:**
**Base:**
**Baseline:**

**What to build:** Complete end-to-end realtime sync and reverse proxy wiring: emit `task:deleted`, `project:created`, `project:updated`, and `project:deleted` events from the API to workspace rooms, mount `useWorkspaceRealtime` in `AppFrame` so lists, boards, dashboard, and projects stay live without manual reloads, and proxy `/mcp` + `/mcp/:path*` alongside `/socket.io/:path*` in Next.js config.

- [ ] `RealtimeGateway` emits `task:deleted`, `project:created`, `project:updated`, and `project:deleted` to the workspace room when tasks or projects change
- [ ] `AppFrame` mounts `useWorkspaceRealtime(ws)` and invalidates affected TanStack Query caches (tasks, projects, dashboard) on inbound events without refetching a just-deleted detail route into a 404 loop
- [ ] `apps/web/next.config.ts` rewrites `/mcp`, `/mcp/:path*`, and `/socket.io/:path*` to `API_URL` when real-API mode is enabled
- [ ] Unit/integration tests verify both API event emission and web socket subscription/query invalidation

## Test plan (added by /dev:implement-ticket)

## Result
