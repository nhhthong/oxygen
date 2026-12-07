# T-48: Unify Dashboard heading hierarchy and add clear empty and loading states

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.3
**Blocked by:** T-45, T-46
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/src/components/dashboard/ProjectProgressChart.tsx, apps/web/src/components/dashboard/WorkloadChart.tsx, apps/web/src/components/dashboard/RecentActivity.tsx, apps/web/messages/en.json, apps/web/messages/vi.json
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/dashboard.spec.ts` passes heading consistency, loading state, and empty-state assertions, and `astryx doctor --built apps/web` exits 0
**Step:**
**Base:**
**Baseline:**

**What to build:** Align heading typography across all Dashboard stat cards, charts, and the project progress card, and provide clear loading and empty states when metrics or activity arrays are empty (with full `en` and `vi` translation parity).

- [x] Dashboard stat cards, charts, and project progress card use a consistent heading hierarchy
- [x] Dashboard renders clear loading and empty states when workspace metrics or activity are empty
- [x] `en.json` and `vi.json` stay in key parity (`messages.test.ts` passes)
- [x] `e2e/dashboard.spec.ts` passes and `astryx doctor --built apps/web` exits 0

## Test plan (added by /dev:implement-ticket)
- `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web test && pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built .` (includes `messages.test.ts` key parity).
- `e2e/dashboard.spec.ts` runs in CI.

## Result
- Unified `ProjectProgressChart` and `RecentActivity` card headings to `Heading level={4} accessibilityLevel={2}` (matching `StatCards` and `@astryxdesign/charts` `Chart` titles), added `noProjects`/`noTasks` empty states in `en.json`/`vi.json`, and added `role="status"` loading label in `DashboardPage`.
- Proof: `playwright test` (`dashboard.spec.ts` + 72/72 passed) & `astryx doctor --built .` (29 pass, 0 fail). Verdict: VERIFIED.
