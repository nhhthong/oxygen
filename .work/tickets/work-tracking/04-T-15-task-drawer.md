# T-15: Task detail as a drawer from lists

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.7
**Blocked by:** T-14
**Status:** in-review
**Tracker:** #34
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/layout.tsx, apps/web/src/app/[ws]/@drawer/default.tsx, apps/web/src/app/[ws]/@drawer/(.)tasks/[key]/page.tsx, apps/web/src/app/[ws]/@drawer/[...rest]/page.tsx, apps/web/src/components/tasks/TaskDetail.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/src/components/tasks/TaskDrawer.tsx, apps/web/e2e/task-detail.spec.ts
**Proof:** Playwright: clicking OXY-1 in `/acme/tasks` opens a drawer over the list and the URL becomes `/acme/tasks/OXY-1`; Escape or back closes it; reloading that URL shows the full page; zero console errors.
**Step:** deliver
**Base:** T-14 (#46)
**Baseline:** green

**What to build:** From a list, a task opens in a drawer with a shareable URL; the same URL loaded directly is the full page.

- [x] Intercepting + parallel routes; if they fail under `next start`, fall back to a `?task=` drawer and record it in DECISIONS.md

## Test plan (added by /dev:implement-ticket)
Tier: light. Playwright (`task-detail.spec.ts`): click in list → drawer (dialog) with the task, URL `/acme/tasks/KEY`, list still attached; Escape closes and returns to `/acme/tasks`; reload on the task URL shows the page without a drawer; navigating to another page clears the drawer. Full suite.

## Result
Goal: tasks opened from a list show in a drawer with a shareable URL.
- Parallel slot `@drawer` in `[ws]`: `(.)tasks/[key]` intercepts in-app navigation; `default.tsx` and `[...rest]` render nothing so other navigations clear the slot.
- `TaskDrawer` (Astryx Drawer, 720 px; closing = `router.back()`); `TaskDetail` gains `variant="drawer"` (one column, properties under the title).
- Intercepting routes work under `next build && next start`: the `?task=` fallback was not needed, so DECISIONS.md is unchanged.
- Proof: `pnpm lint` 0; `pnpm typecheck` ok; `pnpm exec playwright test` 47 passed. VERIFIED.
Applied: test-plan (light), self-review. skip: review-code: tier light.
