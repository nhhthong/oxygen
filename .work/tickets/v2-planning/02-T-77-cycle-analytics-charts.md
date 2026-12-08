# T-77: Cycle progress, burndown/scope, and velocity analytics

**Type:** feature
**Parent:** v2-planning
**Requirements:** R16.2
**Blocked by:** T-76
**Tracker:** https://github.com/nhhthong/oxygen/issues/189
**Status:** ready
**New infrastructure:** none
**Files:** packages/shared/src/cycle.ts, apps/api/src/cycles/cycles.controller.ts, apps/api/src/cycles/cycles.service.ts, apps/api/test/cycles.spec.ts, apps/web/src/api/cycles.ts, apps/web/src/mocks/handlers/cycles.ts, apps/web/src/mocks/handlers/cycles.test.ts, apps/web/src/components/projects/CycleAnalytics.tsx, apps/web/src/components/projects/CyclesView.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/cycles.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- cycles.spec.ts`, `pnpm --filter @oxygen-pm/web test -- cycles.test.ts messages.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/cycles.spec.ts` pass, proving cycle burndown/scope and velocity analytics render accurately via `@astryxdesign/charts` while respecting `D-13` private-project isolation.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add `GET /api/workspaces/:slug/projects/:key/cycles/:cycleId/analytics` returning cycle progress (total/completed tasks & estimates), daily burndown series (ideal vs remaining), and project velocity across recent cycles, mirrored in MSW and rendered in `CyclesView` using `@astryxdesign/charts` (`en`/`vi`).

- [ ] Shared `packages/shared/src/cycle.ts` defines `CycleBurndownPoint`, `CycleVelocityPoint`, and `CycleAnalytics` schemas
- [ ] API `GET .../projects/:key/cycles/:cycleId/analytics` computes progress counts/estimates, daily ideal vs remaining burndown series across `startDate..endDate`, and velocity across project cycles while enforcing `D-13` private-project `404`
- [ ] MSW mirrors `GET .../cycles/:cycleId/analytics` with unit test coverage
- [ ] `CycleAnalytics` renders progress summary cards, burndown line chart, and velocity bar chart via `@astryxdesign/charts` and `@astryxdesign/core` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

## Result
