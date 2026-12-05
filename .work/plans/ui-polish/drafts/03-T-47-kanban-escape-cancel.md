# T-47: Cancel Kanban card drag on Escape without mutating status

**Type:** bug
**Parent:** ui-polish
**Requirements:** R12.4
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/components/projects/KanbanBoard.tsx, apps/web/e2e/project.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts` passes a drag-then-Escape test confirming the card stays in its original column and no status change is applied
**Step:**
**Base:**
**Baseline:**

**What to build:** Allow users on the Kanban board to press `Escape` during an active card drag to abort the drag cleanly, restoring the card to its original column without applying any status move.

- [ ] Pressing `Escape` while dragging a card in `KanbanBoard` cancels the drag, cleans up window listeners, and leaves the card's status unchanged
- [ ] `e2e/project.spec.ts` covers drag-then-`Escape` cancellation and verifies no status mutation occurs
- [ ] `pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts` passes

## Test plan (added by /dev:implement-ticket)

## Result
