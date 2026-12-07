# T-52: Save task field edits from task detail and card moves on the board

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.3
**Blocked by:** None (can start immediately)
**Status:** in-progress
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/src/api/tasks.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts, apps/web/e2e/project.spec.ts, docs/DECISIONS.md
**Proof:** `pnpm e2e` passes; on the Docker stack, edits and a board move are still there after a reload
**Step:**
**Base:**
**Baseline:**

**What to build:** A person edits title, description, status, priority, assignee, due date and labels in task detail (page and drawer), and a board move is saved.

- [ ] Each field edit is saved through `PATCH :key` and survives a reload
- [ ] A failed save shows an error
- [ ] A board move survives a reload
- [ ] No console errors on task detail and board

## Test plan (added by /dev:implement-ticket)

## Result
- Code is written in the uncommitted working tree on `main`; not yet split into its own branch or PR. Verified on 2026-12-07 with all uncommitted work together: `pnpm lint`, `pnpm typecheck`, `pnpm test` (166), `pnpm e2e` (72) and a walk on the Docker stack.
- Prove on a separate compose project with fresh volumes: the working database already has `WorkspaceLlmKey.model` from unrelated uncommitted work, and the API runs `prisma db push` at start.
