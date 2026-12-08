# T-74: Notification Inbox backend, @mentions, fan-out, and realtime delivery

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.1
**Blocked by:** T-72
**Tracker:** https://github.com/nhhthong/oxygen/issues/183
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/notification.ts, packages/shared/src/index.ts, apps/api/src/notifications/notifications.module.ts, apps/api/src/notifications/notifications.controller.ts, apps/api/src/notifications/notifications.service.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/app.module.ts, apps/api/test/notifications.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/notifications.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/mocks/handlers/notifications.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- notifications.spec.ts`, and `pnpm --filter @oxygen-pm/web test -- notifications.test.ts` pass, proving assignments, `@mentions`, watched-task updates, and agent actions generate per-user notifications respecting private-project boundaries, emit realtime `notification:created`, and support mark-read/read-all.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add the `Notification` Prisma model, shared Zod schemas, `NotificationsModule` (`GET /api/workspaces/:slug/notifications`, `PATCH .../notifications/:id/read`, `POST .../notifications/read-all`), automatic notification fan-out on task assignment, `@mentions` in comments, watched-task updates/comments, and `viaAgent` actions (skipping self-notifications and respecting `D-13` private-project access), realtime `notification:created` to `user:<userId>`, and MSW parity.

- [ ] Prisma schema adds `Notification` (`id`, `workspaceId`, `userId`, `type`, `title`, `body`, `taskKey`, `actorId`, `viaAgent`, `readAt`, `createdAt`, `@@index([workspaceId, userId, readAt])`, `onDelete: Cascade`) and applies cleanly via `prisma db push`
- [ ] Shared `packages/shared/src/notification.ts` defines `NotificationType`, `Notification`, `NotificationList` (including `unreadCount`), and `NotificationsQuery`
- [ ] `NotificationsService` fans out notifications on assignment, `@mention` in comments, watched-task updates/comments, and `viaAgent` mutations, never notifying the actor themselves and never notifying users without access to a `private` project (`D-13`), emitting `notification:created` to `user:<userId>`
- [ ] API endpoints (`GET`, `PATCH /:id/read`, `POST /read-all`) enforce workspace membership and own-user isolation (`404` for other users' or NUL-byte IDs), mirrored in MSW with Vitest coverage

## Test plan (added by /dev:implement-ticket)

## Result
