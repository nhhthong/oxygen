# T-17: Kanban board view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.5
**Blocked by:** T-16
**Status:** in-review
**Tracker:** #36
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/project.spec.ts
**Proof:** Playwright: `/acme/projects/OXY?view=board` shows one column per project status with counts; dragging a card Todo → Done moves it on the page; a card opens the drawer; reload restores the seed; zero console errors.
**Step:** deliver
**Base:** 682bc67
**Baseline:** green (project.spec.ts)

**What to build:** The project Board view (`kanban-board`) lets users drag cards between status columns; nothing is saved.

- [x] Local state only, no API call

## Test plan (added by /dev:implement-ticket)

Tier `light`. One Playwright test in `e2e/project.spec.ts`: Board tab sets `?view=board`; column count and per-column card counts match the API; mouse drag Todo → Done moves the card; the card menu moves another to In Review; reload restores; a card link opens the drawer. Fixture fails on any console error.

## Result

Goal: project Board view with drag between status columns, nothing saved.
- `KanbanBoard`: one Astryx `Card` column per project status with a count; pointer drag (4px threshold, floating copy, drop column highlighted) adapted from the Astryx `kanban-board` template; a "Move to <status>" `MoreMenu` per card as the keyboard path; card title links to the task (drawer).
- Project page: List/Board `TabList`, `?view=board`.
- Proof: `pnpm exec playwright test --trace off e2e/project.spec.ts` → `3 passed`. Mid-drag check: pointer (1000,500), ghost at (986,482). Verdict: VERIFIED.
- ASK: keyboard access for drag? -> a card menu with "Move to" items, as the Astryx template does.
- Follow-up: Escape does not cancel a drag in progress (pointercancel and drop outside a column do).
- Applied: test-plan (light), self-review of `git diff 682bc67`. skip: explore-why: no existing code changed in shape.
