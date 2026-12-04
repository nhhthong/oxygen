# T-39: S3/MinIO presigned file uploads and task attachments

**Type:** feature
**Parent:** backend
**Requirements:** R0.8
**Blocked by:** T-37
**Status:** ready
**New infrastructure:** S3/MinIO
**Files:** packages/shared/src/task.ts, apps/api/prisma/schema.prisma, apps/api/src/files/files.module.ts, apps/api/src/files/s3.service.ts, apps/api/src/files/files.controller.ts, apps/api/test/files.spec.ts, apps/web/src/api/tasks.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` presigns upload URL (rejecting > 25 MB), uploads blob to MinIO, attaches metadata to task, and `GET /tasks/:key` returns attachment with download URL
**Step:**
**Base:**
**Baseline:**

**What to build:** S3-compatible / MinIO presigned upload and download flow for task attachments with a 25 MB default size limit, persisted attachment metadata in PostgreSQL, and `apps/web` attachment API wiring.

- [ ] `TaskAttachment` schema added to `packages/shared` and Prisma
- [ ] Presigned upload endpoint validates file size (`<= 25 MB` default), content type, and workspace membership (`404` non-member)
- [ ] Confirming/attaching stores metadata in PostgreSQL and `GET /tasks/:key` returns attachments with presigned download URLs
- [ ] Integration test verifies upload, download, > 25 MB rejection, and non-member `404` against MinIO/S3

## Test plan (added by /dev:implement-ticket)

## Result
