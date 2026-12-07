# T-53: Add comments and attachments from task detail

**Type:** feature
**Parent:** task-crud
**Requirements:** R13.2, R13.3
**Blocked by:** T-51, T-52
**Status:** done
**Tracker:** https://github.com/nhhthong/oxygen/issues/133
**New infrastructure:** none
**Files:** apps/web/src/components/tasks/TaskDetail.tsx, apps/web/src/api/tasks.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/task-detail.spec.ts
**Proof:** `pnpm e2e` passes; on the Docker stack, a posted comment and an uploaded file are still there after a reload and the file downloads with the same bytes
**Step:** close
**Base:** 7d9edbc
**Baseline:** green

**What to build:** A person posts comments and uploads and downloads files from task detail.

- [x] The comment text shows on its activity entry
- [x] An uploaded file is listed and downloads
- [x] A failed upload shows an error

## Test plan (added by /dev:implement-ticket)
- `apps/web/e2e/task-detail.spec.ts`: verifies uploading `spec.txt` adds the download link and posting a comment appends its text to the activity list.
- `apps/api/test/local-storage.spec.ts` + `apps/api/test/files.spec.ts`: verifies API attachment presign, confirm, and byte-exact download.

## Result
- Code delivered on `main` in `7d9edbc`.
- Proof: `pnpm --filter @oxygen-pm/web exec playwright test` (72 passed), `pnpm --filter @oxygen-pm/api test` (16 passed), `pnpm lint`, `pnpm typecheck`. Verdict: VERIFIED.
