# T-51: Store attachments on the local disk by default, behind a storage provider

**Type:** task
**Parent:** task-crud
**Requirements:** R13.3
**Blocked by:** None (can start immediately)
**Status:** in-progress
**New infrastructure:** local-disk storage provider with an `uploads` volume (replaces the `s3` compose service)
**Files:** apps/api/src/files/storage.ts, apps/api/src/files/storage.factory.ts, apps/api/src/files/local.storage.ts, apps/api/src/files/local-storage.controller.ts, apps/api/src/files/s3.storage.ts, apps/api/src/files/s3.service.ts, apps/api/src/files/files.module.ts, apps/api/src/files/files.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/app.setup.ts, apps/api/test/local-storage.spec.ts, apps/api/test/files.spec.ts, apps/api/Dockerfile, apps/web/next.config.ts, packages/shared/src/task.ts, docker-compose.yml, .env.example, .gitignore, .dockerignore, README.md, docs/DECISIONS.md
**Proof:** `pnpm --filter @oxygen-pm/api test` passes with `DATABASE_URL` and `S3_ENDPOINT` set; on the Docker stack without an `s3` service, a 24 MB file uploads and downloads through the web origin
**Step:**
**Base:**
**Baseline:**

**What to build:** A person can attach and download files on the default stack with no object store to run. S3-compatible storage stays available with `STORAGE_DRIVER=s3`, and a new provider is one class plus one line in the factory.

- [ ] Without `STORAGE_DRIVER`, files are stored under `STORAGE_LOCAL_DIR`, even when `S3_*` values are present
- [ ] Upload and download links are signed and expire; a path outside the storage root is rejected
- [ ] A file between 10 MB and 25 MB uploads through the web proxy; a file over 25 MB is rejected
- [ ] `STORAGE_DRIVER=s3` passes `test/files.spec.ts`

## Test plan (added by /dev:implement-ticket)

## Result
- Code is written in the uncommitted working tree on `main`; not yet split into its own branch or PR. Verified on 2026-12-07 with all uncommitted work together: `pnpm lint`, `pnpm typecheck`, `pnpm test` (166), `pnpm e2e` (72) and a walk on the Docker stack.
- Shared files (`README.md`, `.env.example`, `docker-compose.yml`, `docs/DECISIONS.md`) also carry OAuth and LLM hunks that belong to other changes.
- Size is close to the 400-line cap: check `git diff --stat` on the branch.
- Prove on a separate compose project with fresh volumes: the working database already has `WorkspaceLlmKey.model` from unrelated uncommitted work, and the API runs `prisma db push` at start.
