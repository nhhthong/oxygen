# T-77: Cycle progress, burndown/scope, and velocity analytics

**Type:** feature
**Parent:** v2-planning
**Requirements:** R16.2
**Blocked by:** T-76
**Tracker:** https://github.com/nhhthong/oxygen/issues/189
**Status:** done
**New infrastructure:** none
**Files:** packages/shared/src/cycle.ts, apps/api/src/cycles/cycles.controller.ts, apps/api/src/cycles/cycles.service.ts, apps/api/test/cycles.spec.ts, apps/web/src/api/cycles.ts, apps/web/src/mocks/handlers/cycles.ts, apps/web/src/mocks/handlers/cycles.test.ts, apps/web/src/components/projects/CycleAnalytics.tsx, apps/web/src/components/projects/CyclesView.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/cycles.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test -- cycles.spec.ts`, `pnpm --filter @oxygen-pm/web test -- cycles.test.ts messages.test.ts`, and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/cycles.spec.ts` pass, proving cycle burndown/scope and velocity analytics render accurately via `@astryxdesign/charts` while respecting `D-13` private-project isolation.
**Step:** close
**Base:** 4a71537
**Baseline:** T-76 committed on `feat/epic-v2-planning`

**What to build:** Add `GET /api/workspaces/:slug/projects/:key/cycles/:cycleId/analytics` returning cycle progress (total/completed tasks & estimates), daily burndown series (ideal vs remaining), and project velocity across recent cycles, mirrored in MSW and rendered in `CyclesView` using `@astryxdesign/charts` (`en`/`vi`).

- [x] Shared `packages/shared/src/cycle.ts` defines `CycleBurndownPoint`, `CycleVelocityPoint`, and `CycleAnalytics` schemas
- [x] API `GET .../projects/:key/cycles/:cycleId/analytics` computes progress counts/estimates, daily ideal vs remaining burndown series across `startDate..endDate`, and velocity across project cycles while enforcing `D-13` private-project `404`
- [x] MSW mirrors `GET .../cycles/:cycleId/analytics` with unit test coverage
- [x] `CycleAnalytics` renders progress summary cards, burndown line chart, and velocity bar chart via `@astryxdesign/charts` and `@astryxdesign/core` (`en`/`vi` i18n, Playwright E2E green)

## Test plan (added by /dev:implement-ticket)

1. API integration (`apps/api/test/cycles.spec.ts`): verify `GET .../cycles/:cycleId/analytics` returns valid `CycleAnalytics` with accurate progress counts/estimates, daily ideal/remaining/scope burndown series, chronological velocity across project cycles, Guest read access on workspace-visible projects, `404 cycle_not_found` on missing/NUL-byte cycle IDs, and `D-13` `404 project_not_found` on private projects for non-members.
2. MSW & i18n unit tests (`apps/web/src/mocks/handlers/cycles.test.ts`, `apps/web/src/i18n/messages.test.ts`): verify MSW analytics parity, 404/D-13 isolation, and `en`/`vi` key parity.
3. Playwright E2E (`apps/web/e2e/cycles.spec.ts`): verify `CycleAnalytics` renders progress summary cards, Burndown line chart, and Project velocity bar chart for the active cycle and updates when switching cycles.
4. Static checks: `pnpm lint`, `pnpm --filter @oxygen-pm/web exec next typegen`, `pnpm typecheck`.

## Result

- API `test/cycles.spec.ts`: 3 passed
- Web `cycles.test.ts` + `messages.test.ts`: 4 passed (2 files)
- Playwright `e2e/cycles.spec.ts`: 1 passed (6.9s)
- `pnpm lint && pnpm --filter @oxygen-pm/web exec next typegen && pnpm typecheck`: PASS

