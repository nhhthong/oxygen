# T-48: Unify Dashboard heading hierarchy and add clear empty and loading states

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.3
**Blocked by:** T-45, T-46
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatCards.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/src/components/dashboard/ProjectProgressChart.tsx, apps/web/src/components/dashboard/WorkloadChart.tsx, apps/web/src/components/dashboard/RecentActivity.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/dashboard.spec.ts` passes heading consistency, loading state, and empty-state assertions, and `astryx doctor --built apps/web` exits 0
**Step:**
**Base:**
**Baseline:**

**What to build:** Align heading typography across all Dashboard stat cards, charts, and the project progress card, and provide clear loading and empty states when metrics or activity arrays are empty (with full `en` and `vi` translation parity).

- [ ] Dashboard stat cards, charts, and project progress card use a consistent heading hierarchy
- [ ] Dashboard renders clear loading and empty states when workspace metrics or activity are empty
- [ ] `en.json` and `vi.json` stay in key parity (`messages.test.ts` passes)
- [ ] `e2e/dashboard.spec.ts` passes and `astryx doctor --built apps/web` exits 0

## Test plan (added by /dev:implement-ticket)

## Result
