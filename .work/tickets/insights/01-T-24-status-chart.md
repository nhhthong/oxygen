# T-24: Dashboard tasks-by-status chart

**Type:** feature
**Parent:** insights
**Requirements:** R7.2
**Blocked by:** None (can start immediately)
**Status:** in-review
**Tracker:** #55
**New infrastructure:** charting library: `@astryxdesign/charts` canary if a prototype renders it with Astryx 0.7.17 and React 19.3 without console errors; else Recharts (DECISIONS fallback)
**Files:** packages/shared/src/dashboard.ts, packages/shared/src/dashboard.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/handlers/dashboard.ts, apps/web/src/mocks/handlers/dashboard.test.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/dashboard.ts, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/package.json, pnpm-lock.yaml, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts, docs/DECISIONS.md, .work/spec-index.md
**Proof:** Vitest: summary counts tasks per status category. Playwright: `/acme/dashboard` shows the tasks-by-status chart whose counts match `GET /api/workspaces/acme/dashboard`; zero console errors.
**Step:** deliver
**Base:** bb422ea (chore: plan insights)
**Baseline:** green (full e2e at T-23: 56 passed)

**What to build:** The Dashboard page replaces its placeholder with a chart of the workspace's tasks by status.

- [x] Chart library chosen by a prototype; the choice and rejected option recorded in docs/DECISIONS.md and a D-n note
- [x] Chart has an accessible text alternative (counts per status)

## Test plan (added by /dev:implement-ticket)

Tier `light`. Prototype first (throwaway branch `spike/charts`, deleted): install the charts canary, render a bar chart, check build, typecheck, console, light and dark, and the accessibility tree. Then Vitest: `DashboardSummary` rejects an unknown category; `summarizeDashboard` counts per category in order with zeros. Playwright `dashboard.spec.ts`: the chart image and the hidden count list match `GET /dashboard` (120 tasks in all).

## Result

Goal: the Dashboard shows tasks by status; the charting library is settled by a prototype.
- Prototype: `@astryxdesign/charts@0.7.17-canary.g4493a3c` renders with theme tokens in light and dark, no console errors; newer canaries pin core 0.7.18-canary. Chosen and pinned: D-5, docs/DECISIONS.md, spec index infrastructure row.
- Contract `DashboardSummary {byStatus[{category, count}]}`; mock `GET /api/workspaces/:slug/dashboard` via pure `summarizeDashboard`; `useDashboard`.
- Page: placeholder replaced; `StatusChart` (Astryx `Chart` + `bar`, in a `Card`), counts also in a visually hidden list.
- Proof: `pnpm test` → shared 77, web 45 passed; `pnpm exec playwright test --trace off` → `57 passed`. Verdict: VERIFIED.
- ASK: group by status name or category? -> category: names are per project, categories are shared.
- Applied: explore-prototype (inline spike), test-plan (light), test-tdd, self-review of the diff.
