# T-46: Align Getting started demo seed status with task completion

**Type:** bug
**Parent:** ui-polish
**Requirements:** R12.5
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts
**Proof:** `pnpm --filter @oxygen-pm/web test` passes deterministic seed and status-to-completion invariant checks on `seed.test.ts`
**Step:**
**Base:**
**Baseline:**

**What to build:** Fix the demo workspace seed so the `"Getting started"` project's status matches its actual task completion ratio while preserving all existing deterministic seed invariants (120 tasks, 3 represented non-archived statuses, Ada's 5+ open due-dated tasks, and `OXY` having at least 2 `Todo` tasks).

- [ ] `"Getting started"` (`p_gs`) status in the seed matches its task completion ratio (no longer `completed` at 7%)
- [ ] `seed.test.ts` asserts status-to-completion consistency alongside existing deterministic invariants
- [ ] `pnpm --filter @oxygen-pm/web test` passes

## Test plan (added by /dev:implement-ticket)

## Result
