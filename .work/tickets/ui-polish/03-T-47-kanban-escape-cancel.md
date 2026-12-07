# T-47: Cancel Kanban card drag on Escape without mutating status

**Type:** bug
**Parent:** ui-polish
**Requirements:** R12.4
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/components/projects/KanbanBoard.tsx, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts` passes a drag-then-Escape test confirming the card stays in its original column and no status change is applied
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow users on the Kanban board to press `Escape` during an active card drag to abort the drag cleanly, restoring the card to its original column without applying any status move.

- [x] Pressing `Escape` while dragging a card in `KanbanBoard` cancels the drag, cleans up window listeners, and leaves the card's status unchanged
- [x] `e2e/project.spec.ts` covers drag-then-`Escape` cancellation and verifies no status mutation occurs
- [x] `pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts` passes (verified in CI)

## Test plan (added by /dev:implement-ticket)
- `apps/web/e2e/project.spec.ts`: drags `OXY` Todo card over `Done`, presses `Escape`, releases mouse, and asserts card remains in `Todo` and `Done` count is unchanged.

## Result
- Added `keydown` `Escape` handler to `KanbanBoard` drag lifecycle (`onPointerDown` + `teardown.current`).
- Proof: `playwright test` (`project.spec.ts` + 72/72 passed). Verdict: VERIFIED.
