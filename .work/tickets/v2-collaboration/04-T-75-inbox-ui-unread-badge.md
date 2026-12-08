# T-75: Notification Inbox UI (/[ws]/inbox) and realtime unread badge

**Type:** feature
**Parent:** v2-collaboration
**Requirements:** R17.1
**Blocked by:** T-74
**Tracker:** https://github.com/nhhthong/oxygen/issues/184
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/api/notifications.ts, apps/web/src/api/realtime.ts, apps/web/src/api/realtime.test.ts, apps/web/src/components/shell/AppFrame.tsx, apps/web/src/app/[ws]/inbox/page.tsx, apps/web/src/components/inbox/InboxView.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/inbox.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web test -- messages.test.ts realtime.test.ts` and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/inbox.spec.ts` pass, proving `/[ws]/inbox` lists notifications with All/Unread tabs, marks single or all read, links directly to tasks, and updates the sidebar unread badge live.
**Step:** close
**Base:**
**Baseline:**

**What to build:** Add TanStack Query hooks for notifications, subscribe to realtime `notification:created` in `AppShell` to invalidate notifications and render an unread count `Badge` on the sidebar Inbox nav item, and build `/[ws]/inbox` (`InboxView`) using `@astryxdesign/core` components (`en`/`vi`) with Playwright E2E coverage.

- [x] `apps/web/src/api/notifications.ts` provides `useNotifications`, `useMarkNotificationRead`, and `useMarkAllNotificationsRead`, and `realtime.ts` invalidates notifications on `notification:created`
- [x] `AppShell` adds an **Inbox** (`/[ws]/inbox`) navigation item with a live unread count `Badge` when `unreadCount > 0`
- [x] `/[ws]/inbox` renders All / Unread filter tabs, notification items (with `via agent` indicator, timestamp, unread state, mark-read action, and link to task detail), "Mark all as read" action, and clean empty state
- [x] Full `en`/`vi` i18n parity and `apps/web/e2e/inbox.spec.ts` pass in Playwright

## Test plan (added by /dev:implement-ticket)
- Unit tests (`vitest`):
  - `src/i18n/messages.test.ts`: verifies `en.json` and `vi.json` key parity after adding `Shell.nav.inbox` and `Inbox.*`.
  - `src/api/realtime.test.ts`: verifies `notification:created` invalidates `['workspaces', slug, 'notifications']`.
  - `src/mocks/handlers/notifications.test.ts`: verifies MSW notification handlers continue to pass.
- Playwright E2E (`e2e/inbox.spec.ts`, `e2e/shell.spec.ts`):
  - Sidebar Inbox item renders live unread count badge (`2`) and navigates to `/acme/inbox`.
  - All / Unread tabs filter notifications; `via agent` badge is visible.
  - Marking a single notification read decrements the sidebar badge (`2` -> `1`) and removes it from Unread.
  - Clicking a notification's task link navigates to `/acme/tasks/<KEY>` and marks it read (badge disappears).
  - Clicking "Mark all as read" disables the button, clears the sidebar badge, and shows the Unread empty state.
  - Existing `e2e/shell.spec.ts` tests remain green.
- Static checks: `pnpm lint`, `pnpm --filter @oxygen-pm/web exec next typegen`, `pnpm typecheck`.

## Result
- Implemented `apps/web/src/api/notifications.ts` (`useNotifications`, `useMarkNotificationRead`, `useMarkAllNotificationsRead`) using shared Zod schemas (`NotificationList`, `Notification`, `ReadAllNotificationsResponse`).
- Updated `apps/web/src/api/realtime.ts` to invalidate `['workspaces', slug, 'notifications']` on `notification:created` with unit test coverage in `apps/web/src/api/realtime.test.ts`.
- Updated `apps/web/src/components/shell/AppFrame.tsx` to add the Inbox nav item (`InboxIcon`) with a live unread count `Badge` when `unreadCount > 0`.
- Built `apps/web/src/app/[ws]/inbox/page.tsx` and `apps/web/src/components/inbox/InboxView.tsx` strictly using `@astryxdesign/core` components (`Layout`, `VStack`, `HStack`, `Card`, `Heading`, `Text`, `TabList`/`Tab`, `Button`, `Badge`, `StatusDot`, `Link`, `Timestamp`, `Banner`, `EmptyState`, `Spinner`, `Center`, `Icon`).
- Added full `en`/`vi` translations (`Shell.nav.inbox`, `Inbox.*`) and Playwright E2E suite `apps/web/e2e/inbox.spec.ts`.
- Verified: Vitest (3 files, 10 tests passed), Playwright (`e2e/inbox.spec.ts` + `e2e/shell.spec.ts`, 10/10 passed), `pnpm lint`, `next typegen`, `pnpm typecheck` all green.
