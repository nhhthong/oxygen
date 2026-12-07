# T-55: Preselect the viewed project in "New task"

**Type:** bug
**Parent:** task-crud
**Requirements:** R13.1
**Blocked by:** None (can start immediately)
**Status:** done
**Tracker:** https://github.com/nhhthong/oxygen/issues/135
**New infrastructure:** none
**Files:** apps/web/src/components/shell/QuickCreateTask.tsx, apps/web/e2e/shell.spec.ts
**Proof:** `pnpm e2e`: on a project that is not the first open one, "New task" shows that project and the created key has its prefix
**Step:** close
**Base:** 9df11d6
**Baseline:** green

**What to build:** "New task" opened from a project page creates the task in that project instead of the first open project.

- [x] On an open project page, that project is preselected
- [x] Elsewhere, and on a completed or archived project, the first open project stays preselected

## Test plan (added by /dev:implement-ticket)
Tier: light
Seams: `QuickCreateTask` rendered inside `AppFrame` on `/[ws]/projects/[key]` and `/[ws]/home` (Playwright E2E `e2e/shell.spec.ts`)
Baseline: `pnpm --filter @oxygen-pm/web exec playwright test e2e/shell.spec.ts` -> 7 passed

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Preselects viewed open project (`MOB`) and falls back to first open (`OXY`) on completed project (`GS`) | E2E | `apps/web/e2e/shell.spec.ts` (`quick create preselects the viewed open project and falls back to the first open one`) | Seeded projects in `mocks/seed.ts` (`OXY` active, `MOB` active, `GS` completed) + T-55 criteria |

## Result
- Goal: preselect the currently viewed open project when opening "New task" from `/[ws]/projects/[key]`, falling back to `open[0]` elsewhere or on completed/archived projects.
- Changed `QuickCreateForm` in `apps/web/src/components/shell/QuickCreateTask.tsx` to match `pathname === \`/${ws}/projects/${p.key}\`` against `open` projects and added E2E test in `apps/web/e2e/shell.spec.ts`.
- Proof: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test` (14 files / 65 passed), `pnpm --filter @oxygen-pm/web exec playwright test e2e/shell.spec.ts` (8 passed, after red->green TDD). Verdict: VERIFIED.
- Applied: `implement-ticket`, `test-plan`, `test-tdd`, `review-code` (Standards + Spec; Impact/Adversary skipped: tier light, UI preselection only), `review-pr`. Fixed Standards warning (`decodeURIComponent` removed in favor of exact pathname equality).
