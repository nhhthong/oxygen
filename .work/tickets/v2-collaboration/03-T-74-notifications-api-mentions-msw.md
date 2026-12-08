# T-74: Notification Inbox backend, @mentions, fan-out, and realtime delivery

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.1
**Blocked by:** T-72
**Tracker:** https://github.com/nhhthong/oxygen/issues/183
**Status:** done
**New infrastructure:** none
**Files:** apps/api/prisma/schema.prisma, packages/shared/src/notification.ts, packages/shared/src/index.ts, apps/api/src/notifications/notifications.module.ts, apps/api/src/notifications/notifications.controller.ts, apps/api/src/notifications/notifications.service.ts, apps/api/src/realtime/realtime.gateway.ts, apps/api/src/tasks/tasks.service.ts, apps/api/src/tasks/tasks.module.ts, apps/api/src/app.module.ts, apps/api/test/notifications.spec.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/notifications.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/mocks/handlers/notifications.test.ts
**Proof:** `pnpm --filter @oxygen-pm/api prisma:generate`, `pnpm --filter @oxygen-pm/api test -- notifications.spec.ts`, and `pnpm --filter @oxygen-pm/web test -- notifications.test.ts` pass, proving assignments, `@mentions`, watched-task updates, and agent actions generate per-user notifications respecting private-project boundaries, emit realtime `notification:created`, and support mark-read/read-all.
**Step:** close
**Base:**
**Baseline:**

**What to build:** Add the `Notification` Prisma model, shared Zod schemas, `NotificationsModule` (`GET /api/workspaces/:slug/notifications`, `PATCH .../notifications/:id/read`, `POST .../notifications/read-all`), automatic notification fan-out on task assignment, `@mentions` in comments, watched-task updates/comments, and `viaAgent` actions (skipping self-notifications and respecting `D-13` private-project access), realtime `notification:created` to `user:<userId>`, and MSW parity.

- [x] Prisma schema adds `Notification` (`id`, `workspaceId`, `userId`, `type`, `title`, `body`, `taskKey`, `actorId`, `viaAgent`, `readAt`, `createdAt`, `@@index([workspaceId, userId, readAt])`, `onDelete: Cascade`) and applies cleanly via `prisma db push`
- [x] Shared `packages/shared/src/notification.ts` defines `NotificationType`, `Notification`, `NotificationList` (including `unreadCount`), and `NotificationsQuery`
- [x] `NotificationsService` fans out notifications on assignment, `@mention` in comments, watched-task updates/comments, and `viaAgent` mutations, never notifying the actor themselves and never notifying users without access to a `private` project (`D-13`), emitting `notification:created` to `user:<userId>`
- [x] API endpoints (`GET`, `PATCH /:id/read`, `POST /read-all`) enforce workspace membership and own-user isolation (`404` for other users' or NUL-byte IDs), mirrored in MSW with Vitest coverage

## Test plan (added by /dev:implement-ticket)

- API integration (`apps/api/test/notifications.spec.ts` + regression `apps/api/test/tasks.spec.ts`):
  - Task assignment (`createTask`, `updateTask`, `bulkUpdate`) notifies new assignee and skips self-assignment.
  - `@mentions` in comments (email local-part, full email, normalized name, case-insensitive) emit `mentioned` and deduplicate over watcher `commented`; non-mentioned watchers get `commented`; actor is never notified.
  - Watched task updates (`status`/`priority`/`due`/`title`) notify watchers (`task_updated`), skipping actor.
  - `viaAgent: true` mutations produce `agent_action` notifications with `viaAgent: true`.
  - Private project (`D-13`) suppresses notifications for non-members even when `@mentioned`, while allowing Workspace Owners and explicit `ProjectMember`s.
  - Endpoints (`GET` with `unreadOnly`/`limit`, `PATCH /:id/read`, `POST /read-all`) enforce workspace membership (`404 workspace_not_found`) and own-user/NUL-byte isolation (`404 notification_not_found`).
  - Realtime `notification:created` is delivered only to the recipient's `workspace:<id>:user:<id>` socket room.
- MSW Vitest (`apps/web/src/mocks/handlers/notifications.test.ts`):
  - Verifies seeded notifications (unread + `viaAgent: true`), `unreadOnly`/`limit` filtering, own-user/workspace/NUL-byte `404` isolation, and `read-all`.
- Static checks: `pnpm lint && pnpm typecheck`.

## Result

- `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen pnpm --filter @oxygen-pm/api exec prisma db push && pnpm --filter @oxygen-pm/api exec prisma generate`: PASS
- `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen S3_ENDPOINT=http://localhost:8333 pnpm --filter @oxygen-pm/api exec vitest run test/notifications.spec.ts test/tasks.spec.ts`: PASS (2 files, 11/11 tests)
- `pnpm --filter @oxygen-pm/web exec vitest run src/mocks/handlers/notifications.test.ts`: PASS (1 file, 3/3 tests)
- `pnpm lint && pnpm typecheck`: PASS (0 errors across `shared`, `api`, `web`)

