# T-53: Add comments and attachments from task detail

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.3
**Blocked by:** T-51, T-52
**Status:** in-progress
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm e2e` passes; on the Docker stack, a posted comment and an uploaded file are still there after a reload and the file downloads with the same bytes
**Step:**
**Base:**
**Baseline:**

**What to build:** A person posts comments and uploads and downloads files from task detail.

- [ ] The comment text shows on its activity entry
- [ ] An uploaded file is listed and downloads
- [ ] A failed upload shows an error

## Test plan (added by /dev:implement-ticket)

## Result
- Code is written in the uncommitted working tree on `main`; not yet split into its own branch or PR. Verified on 2026-12-07 with all uncommitted work together: `pnpm lint`, `pnpm typecheck`, `pnpm test` (166), `pnpm e2e` (72) and a walk on the Docker stack.
- Prove on a separate compose project with fresh volumes: the working database already has `WorkspaceLlmKey.model` from unrelated uncommitted work, and the API runs `prisma db push` at start.
