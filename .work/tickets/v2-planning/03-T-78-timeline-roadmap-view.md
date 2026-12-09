# T-78: Timeline / Roadmap view (?view=timeline)

**Type:** feature
**Parent:** v2-planning
**Requirements:** R16.3
**Blocked by:** T-76
**Tracker:** https://github.com/nhhthong/oxygen/issues/190
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/components/projects/TimelineView.tsx, apps/web/src/components/projects/timelineRange.ts, apps/web/src/components/projects/timelineRange.test.ts, apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/timeline.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web test -- timelineRange.test.ts messages.test.ts` and `PW_CHROMIUM_PATH=... pnpm --filter @oxygen-pm/web exec playwright test e2e/timeline.spec.ts` pass, proving `?view=timeline` renders project cycles and scheduled tasks across dates with an unscheduled bucket and clickable links to task detail.
**Step:** close
**Base:** b6d0f80
**Baseline:** green

**What to build:** Add a Timeline / Roadmap view (`?view=timeline`) in the project view switcher alongside List, Board, and Cycles, plotting cycles (`startDate`–`endDate`) and tasks (`dueDate` / cycle span) across a navigable date window with an unscheduled items section and direct links to task detail (`en`/`vi`, `@astryxdesign/core` only).

- [x] Pure date-window math helper (`timelineRange.ts`) computes window bounds, week/day buckets, and bar offsets/spans with Vitest unit tests (`timelineRange.test.ts`)
- [x] `TimelineView.tsx` renders cycles and scheduled tasks plotted across the timeline window (with Previous / Today / Next navigation and clickable task links) plus an Unscheduled section for tasks without dates, using `@astryxdesign/core` components only (no Tailwind, no raw `#hex`)
- [x] Project page (`/[ws]/projects/[key]`) integrates `?view=timeline` cleanly into the view tabs alongside List, Board, and Cycles
- [x] Full `en`/`vi` i18n parity and `apps/web/e2e/timeline.spec.ts` pass in Playwright

## Test plan (added by /dev:implement-ticket)
- Unit: `timelineRange.test.ts` (window, buckets, bars, split); `messages.test.ts` parity.
- E2E: `timeline.spec.ts` (tab, cycles, scheduled links, unscheduled, Previous/Today/Next).

## Result
Timeline tab (`?view=timeline`) added; helper tests 4, messages parity, Playwright timeline + cycles, lint and typecheck pass.
