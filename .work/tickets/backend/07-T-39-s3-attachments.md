# T-39: S3/MinIO presigned file uploads and task attachments

**Tracker:** https://github.com/nhhthong/oxygen/issues/89
**Type:** feature
**Parent:** backend
**Requirements:** R0.8
**Blocked by:** T-37 (#87)
**Status:** in-review
**New infrastructure:** S3/MinIO
**Files:** packages/shared/src/task.ts, apps/api/package.json, apps/api/prisma/schema.prisma, apps/api/src/app.module.ts, apps/api/src/files/files.module.ts, apps/api/src/files/s3.service.ts, apps/api/src/files/files.controller.ts, apps/api/src/tasks/tasks.service.ts, apps/api/test/files.spec.ts, apps/web/src/api/tasks.ts, .github/workflows/ci.yml
**Proof:** `pnpm --filter @oxygen-pm/api test` presigns upload URL (rejecting > 25 MB), uploads blob to S3, attaches metadata to task, and `GET /tasks/:key` returns attachment with download URL
**Step:** deliver
**Base:** 08cae37
**Baseline:** green

**What to build:** S3-compatible / MinIO presigned upload and download flow for task attachments with a 25 MB default size limit, persisted attachment metadata in PostgreSQL, and `apps/web` attachment API wiring.

- [x] `TaskAttachment` schema added to `packages/shared` and Prisma
- [x] Presigned upload endpoint validates file size (`<= 25 MB` default), content type, and workspace membership (`404` non-member)
- [x] Confirming/attaching stores metadata in PostgreSQL and `GET /tasks/:key` returns attachments with presigned download URLs
- [x] Integration test verifies upload, download, > 25 MB rejection, and non-member `404` against S3

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `POST /api/workspaces/:slug/tasks/:key/attachments/presign`, `POST /api/workspaces/:slug/tasks/:key/attachments`, `GET /api/workspaces/:slug/tasks/:key`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `08cae37`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Presign, S3 PUT, confirm, `TaskDetail.attachments` download | integration | `files.spec.ts` | `R0.8`, `packages/shared/src/task.ts` |
| `> 25 MB` rejection `400`, `foo..bar.txt`, non-member `404` | integration | `files.spec.ts` | `MAX_ATTACHMENT_BYTES`, `WorkspaceMemberGuard` |

## Result

- **Goal & change:** Added `TaskAttachment` Prisma & shared schemas, `FilesModule` (`S3Service` + `FilesController`), `TasksService.getTaskDetail` presigned `downloadUrl`s, `apps/web/src/api/tasks.ts` hooks, and SeaweedFS S3 service in CI.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" S3_ENDPOINT="http://localhost:8333" pnpm --filter @oxygen-pm/api test` -> `Test Files 7 passed (7), Tests 11 passed (11)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed: `S3Service.headObject` now reads `ContentLength` and `confirm` enforces `<= MAX_ATTACHMENT_BYTES` (deleting oversized S3 objects), fixed `..` path-segment check so `foo..bar.txt` succeeds, reset `bucketReady` on error, required S3 creds in production, and added S3 readiness wait in CI.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
