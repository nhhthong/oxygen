# T-26: Dashboard progress per project and workload per person

**Type:** feature
**Parent:** insights
**Requirements:** R7.2
**Blocked by:** T-24
**Status:** in-review
**Tracker:** #57
**New infrastructure:** none
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/ProjectProgressChart.tsx, apps/web/src/components/dashboard/WorkloadChart.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts
**Proof:** Vitest: open tasks per person, unassigned counted apart. Playwright: the progress chart lists the 4 projects with their percent; the workload chart lists each member with open tasks; zero console errors.
**Step:** deliver
**Base:** 2ce78ab (T-25)
**Baseline:** green (dashboard.spec.ts)

**What to build:** Two charts: progress of each project, and open tasks per person.

- [x] Progress uses the same rule as the Projects list

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: workload counts open tasks per member, most first, unassigned last; each project's progress equals the Projects list's `summarize`. Playwright: 4 project rows whose progressbars carry the API's percent; the workload chart image and its hidden list match the API, and the workload sums to the open count.

## Result

Goal: progress per project and open tasks per person on the Dashboard.
- Contract: `DashboardSummary` gains `projects [{key, name, progress}]` and `workload [{userId, name, open}]`.
- Mock: project progress reuses `summarize` from the projects handler; workload per assignee, unassigned last.
- UI: `ProjectProgressChart` as `ProgressBar` rows linking to each project (no horizontal bar mark in the charts package, and exact percents read better); `WorkloadChart` bar chart on its own full-width row with short axis names ("Tiara C."), full names in the hidden list.
- Found while building: nine full names overlapped on the axis; fixed as above.
- Proof: `pnpm test` → shared 78, web 48 passed; `pnpm exec playwright test --trace off` → `59 passed`. Verdict: VERIFIED.
- Follow-up: chart titles (Chart `title`) and the progress card heading differ slightly in style.
- Applied: test-plan (light), test-tdd, self-review of the diff.
