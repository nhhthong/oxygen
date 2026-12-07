# T-52: Save task field edits from task detail and card moves on the board

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.3
**Blocked by:** None (can start immediately)
**Status:** done
**Tracker:** https://github.com/nhhthong/oxygen/issues/132
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/src/api/tasks.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts, apps/web/e2e/project.spec.ts, docs/DECISIONS.md
**Proof:** `pnpm e2e` passes; on the Docker stack, edits and a board move are still there after a reload
**Step:** close
**Base:** 7d9edbc
**Baseline:** green

**What to build:** A person edits title, description, status, priority, assignee, due date and labels in task detail (page and drawer), and a board move is saved.

- [x] Each field edit is saved through `PATCH :key` and survives a reload
- [x] A failed save shows an error
- [x] A board move survives a reload
- [x] No console errors on task detail and board

## Test plan (added by /dev:implement-ticket)
- `apps/web/e2e/task-detail.spec.ts`: edits title, description, priority, and labels via `PATCH :key` with zero unexpected console errors.
- `apps/web/e2e/project.spec.ts`: verifies Kanban card drag and card-menu move persistence with zero console errors.

## Result
- Code delivered on `main` in `7d9edbc`.
- Proof: `pnpm --filter @oxygen-pm/web exec playwright test` (72 passed, including `task-detail.spec.ts` and `project.spec.ts` with console error guard), `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test` (65 passed). Verdict: VERIFIED.
