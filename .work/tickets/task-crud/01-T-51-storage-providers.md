# T-51: Store attachments on the local disk by default, behind a storage provider

**Type:** task
**Parent:** task-crud
**Requirements:** R13.3
**Blocked by:** None (can start immediately)
**Status:** done
**Tracker:** https://github.com/nhhthong/oxygen/issues/131
**New infrastructure:** local-disk storage provider with an `uploads` volume (replaces the `s3` compose service)
**Files:** apps/api/src/files/storage.ts, apps/api/src/files/storage.factory.ts, apps/api/src/files/local.storage.ts, apps/api/src/files/local-storage.controller.ts, apps/api/src/files/s3.storage.ts, apps/api/src/files/s3.service.ts, apps/api/src/files/files.module.ts, apps/api/src/files/files.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/app.setup.ts, apps/api/test/local-storage.spec.ts, apps/api/test/files.spec.ts, apps/api/Dockerfile, apps/web/next.config.ts, packages/shared/src/task.ts, docker-compose.yml, .env.example, .gitignore, .dockerignore, README.md, docs/DECISIONS.md
**Proof:** `pnpm --filter @oxygen-pm/api test` passes with `DATABASE_URL` and `S3_ENDPOINT` set; on the Docker stack without an `s3` service, a 24 MB file uploads and downloads through the web origin
**Step:** close
**Base:** 7d9edbc
**Baseline:** green

**What to build:** A person can attach and download files on the default stack with no object store to run. S3-compatible storage stays available with `STORAGE_DRIVER=s3`, and a new provider is one class plus one line in the factory.

- [x] Without `STORAGE_DRIVER`, files are stored under `STORAGE_LOCAL_DIR`, even when `S3_*` values are present
- [x] Upload and download links are signed and expire; a path outside the storage root is rejected
- [x] A file between 10 MB and 25 MB uploads through the web proxy; a file over 25 MB is rejected
- [x] `STORAGE_DRIVER=s3` passes `test/files.spec.ts`

## Test plan (added by /dev:implement-ticket)
- `apps/api/test/local-storage.spec.ts`: tests `LocalStorage` signed PUT/GET URLs, tamper rejection (`404`), double-write conflict (`409`), path containment (`pathOf`), and attachment size limits.
- `apps/api/test/files.spec.ts`: tests `STORAGE_DRIVER=s3` presigned upload, `> 25 MB` rejection (`400 invalid_request`), and download URL delivery.
- `apps/web/next.config.ts`: `experimental.proxyClientMaxBodySize: '26mb'` allows 10–25 MB uploads through Next.js `/api/*` rewrite.

## Result
- Code delivered on `main` in `7d9edbc`.
- Proof: `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api test` (12 files / 16 tests passed, including `local-storage.spec.ts` and `files.spec.ts`), `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test` (14 files / 65 tests passed), `playwright test` (72 passed). Verdict: VERIFIED.
