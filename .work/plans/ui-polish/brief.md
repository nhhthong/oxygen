# Brief: ui-polish

## Goal
Polish Oxygen's web UI and Astryx theme (`taste-skill` editorial craft on Landing `/` + `ui-ux-pro-max-skill` UX/theme hierarchy across app views) while resolving the Phase 1 UI follow-ups and keeping Astryx's strict component/token architecture.

## Source & Requirements
Source: `.work/spec-ui-polish.md` (GitHub `#114`)
- `R1.1` — Landing page (`/`): real product screenshot (replacing `/landing/screenshot.svg`), balanced section rhythm, equal edges, subtle entrance motion.
- `R1.2` — Astryx theme: tuned palette/contrast, typography hierarchy, border/radius consistency, and spacing across Light and Dark modes (`@astryxdesign/theme-neutral` extension via Astryx theme editor, no `:root` hex overrides or Tailwind).
- `R1.3` — Dashboard: consistent heading styles across stat cards, charts, and project progress card, plus clear empty/loading states.
- `R1.4` — Kanban board: pressing `Escape` during a drag-in-progress cancels the drag cleanly without firing a status mutation.
- `R1.5` — Demo seed: "Getting started" project status aligns with its task completion ratio (no longer `completed` at 7%), with clean deterministic seed invariants.
- `R1.6` — Cross-app polish: spacing, focus indicators, and responsive behavior (375px and 1280px, Light/Dark) verified in a real browser (`pnpm e2e` + `astryx doctor`).

## Code Map
- Theme & layout: `apps/web/src/app/layout.tsx`, `apps/web/package.json` (`@astryxdesign/core` v0.7.17, `@astryxdesign/theme-neutral` v0.7.17)
- Landing page: `apps/web/src/app/page.tsx` (`IMAGE_URL = '/landing/screenshot.svg'`), `apps/web/src/components/landing/{Features,SelfHost,Footer}.tsx`, `apps/web/public/landing/screenshot.svg`
- Dashboard: `apps/web/src/components/dashboard/{StatCards,StatusChart,ProjectProgressChart,WorkloadChart,RecentActivity}.tsx`, `apps/web/src/app/[ws]/dashboard/page.tsx`
- Kanban board: `apps/web/src/components/projects/KanbanBoard.tsx`, `apps/web/e2e/project.spec.ts`
- Demo seed: `apps/web/src/mocks/seed.ts` (line 60: `{id: 'p_gs', key: 'GS', name: 'Getting started', status: 'completed', color: 'green'}`), `apps/web/src/mocks/seed.test.ts`
- Verification commands: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`, `pnpm --filter @oxygen-pm/web exec astryx doctor --built apps/web`

## Constraints
- Vertical-slice rules: each ticket delivers a complete, verifiable behavior slice with its own tests; no test-only or theme-only unverified slices.
- Astryx rules (`apps/web/AGENTS.md`): no raw `<div>`, no Tailwind, no raw `#hex`/`px` overrides; themes must go through Astryx theme extension (`astryx experimental theme editor` or theme extension), not `:root` CSS hacks.
- PR size cap: ~400 lines per PR (`docs/agents/workflow.md`).
- Starting ticket ID: `T-45` (after `T-44`).
