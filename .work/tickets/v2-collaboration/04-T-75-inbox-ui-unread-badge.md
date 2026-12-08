# T-75: Notification Inbox UI (/[ws]/inbox) and realtime unread badge

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.1
**Blocked by:** T-74
**Tracker:** https://github.com/nhhthong/oxygen/issues/184
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/api/notifications.ts, apps/web/src/api/realtime.ts, apps/web/src/components/shell/AppShell.tsx, apps/web/src/app/[ws]/inbox/page.tsx, apps/web/src/components/inbox/InboxView.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/inbox.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web test -- messages.test.ts realtime.test.ts` and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/inbox.spec.ts` pass, proving `/[ws]/inbox` lists notifications with All/Unread tabs, marks single or all read, links directly to tasks, and updates the sidebar unread badge live.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add TanStack Query hooks for notifications, subscribe to realtime `notification:created` in `AppShell` to invalidate notifications and render an unread count `Badge` on the sidebar Inbox nav item, and build `/[ws]/inbox` (`InboxView`) using `@astryxdesign/core` components (`en`/`vi`) with Playwright E2E coverage.

- [ ] `apps/web/src/api/notifications.ts` provides `useNotifications`, `useMarkNotificationRead`, and `useMarkAllNotificationsRead`, and `realtime.ts` invalidates notifications on `notification:created`
- [ ] `AppShell` adds an **Inbox** (`/[ws]/inbox`) navigation item with a live unread count `Badge` when `unreadCount > 0`
- [ ] `/[ws]/inbox` renders All / Unread filter tabs, notification items (with `via agent` indicator, timestamp, unread state, mark-read action, and link to task detail), "Mark all as read" action, and clean empty state
- [ ] Full `en`/`vi` i18n parity and `apps/web/e2e/inbox.spec.ts` pass in Playwright

## Test plan (added by /dev:implement-ticket)

## Result
