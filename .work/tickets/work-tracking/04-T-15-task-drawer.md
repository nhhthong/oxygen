# T-15: Task detail as a drawer from lists

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.7
**Blocked by:** T-14
**Status:** ready
**Tracker:** #34
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/layout.tsx, apps/web/src/app/[ws]/@drawer/default.tsx, apps/web/src/app/[ws]/@drawer/(.)tasks/[key]/page.tsx, apps/web/src/components/tasks/TaskDrawer.tsx, apps/web/src/components/tasks/TasksTable.tsx, apps/web/e2e/task-detail.spec.ts, docs/DECISIONS.md
**Proof:** Playwright: clicking OXY-1 in `/acme/tasks` opens a drawer over the list and the URL becomes `/acme/tasks/OXY-1`; Escape or back closes it; reloading that URL shows the full page; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** From a list, a task opens in a drawer with a shareable URL; the same URL loaded directly is the full page.

- [ ] Intercepting + parallel routes; if they fail under `next start`, fall back to a `?task=` drawer and record it in DECISIONS.md

## Test plan (added by /dev:implement-ticket)

## Result
