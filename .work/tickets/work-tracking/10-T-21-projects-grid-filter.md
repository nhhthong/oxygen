# T-21: Projects grid toggle and status filter

**Type:** feature
**Parent:** work-tracking
**Requirements:** R8.1, R8.2
**Blocked by:** T-12
**Status:** in-review
**Tracker:** #40
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/projects/page.tsx, apps/web/src/components/projects/ProjectsGrid.tsx, apps/web/src/components/projects/ProjectsToolbar.tsx, apps/web/src/components/projects/ProjectsTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** Playwright: the grid toggle shows 4 cards; the Paused filter shows only paused projects; state in the URL; zero console errors.
**Step:** deliver
**Base:** feat/39-bulk-edit (T-20)
**Baseline:** green (projects.spec.ts)

**What to build:** Projects can be viewed as a grid and filtered by status.

- [x] View and filter in the URL

## Test plan (added by /dev:implement-ticket)

Tier `light` (no new logic beyond a one-line filter). Playwright `projects.spec.ts`: the Grid segment sets `?view=grid` and shows 4 cards; Status Paused sets `&status=paused` and leaves only paused projects; reload keeps both; a card opens its project.

## Result

Goal: view projects as a grid and filter them by status.
- `ProjectsToolbar`: status `Selector` chip and a Table / Grid `SegmentedControl`.
- `ProjectsGrid`: `ClickableCard` per project (key, name, status, progress, open tasks, lead), linking to the project.
- Projects page: `?view=grid` and `?status=` through `history.replaceState` (N-3); "N of M projects"; empty text when no project matches.
- Proof: `pnpm exec playwright test --trace off` → `54 passed`; `pnpm test` green. Verdict: VERIFIED.
- Follow-up: the seed marks "Getting started" Completed while its tasks are 7 % done; seed data, not this ticket.
- ASK: table/grid control? -> `SegmentedControl` (two exclusive layouts), not tabs.
- Applied: test-plan (light), self-review of the diff. skip: test-tdd: no unit logic.
