# Spec: UI/UX & Astryx Theme Polish

## Problem Statement

Oxygen's full-stack backend and core UI are complete, but the web interface still carries Phase 1 visual rough edges: a static SVG placeholder (`screenshot.svg`) on the Landing page, inconsistent heading styles on the Dashboard, missing `Escape` drag-cancellation on the Kanban board, inconsistent demo seed status/progress ("Getting started" marked Completed at 7%), and untuned default `theme-neutral` tokens across Light and Dark modes.

## Solution

Apply editorial clarity, sticky navigation chrome, architectural grid backdrop, full-width hero stage, 12-column Bento feature previews, 2-column Self-Host band, and real product capture to the Landing page, alongside contrast, typography hierarchy, spacing rhythm, chart readability, and clear states across the app through an extended Astryx theme, while preserving Astryx's strict component/token architecture (`@astryxdesign/core` tokens, `No Tailwind`, `No raw #hex`).

## User Stories

- **R1.1.** As a visitor on the Landing page (`/`), I want a crisp, high-craft presentation with a real product screenshot, balanced section rhythm, and subtle motion, so that I immediately understand Oxygen's value for humans and AI agents.
- **R1.2.** As a workspace user, I want a tuned Astryx theme (surface contrast, typography hierarchy, border/radius consistency, and spacing) across both Light and Dark modes, so that dense views feel calm and legible.
- **R1.3.** As a user on the Dashboard, I want consistent heading styles across stat cards, charts, and the project progress card, plus clear empty/loading states, so that insights scan effortlessly.
- **R1.4.** As a user on the Kanban board, I want pressing `Escape` during a drag-in-progress to cancel the drag cleanly, so that I can recover from accidental drags without moving a task.
- **R1.5.** As a user exploring the demo workspace, I want consistent seed project status/progress ("Getting started" status matching its task completion) and clean sample copy, so that demos and screenshots look authentic.
- **R1.6.** As a user across Home, Tasks, Task Detail, and Settings, I want polished spacing, focus indicators, and responsive behavior verified in a real browser.

## Implementation Decisions

- **Design-system seam (R1.2):** Extend `@astryxdesign/theme-neutral` using Astryx's theme editor / theme extension mechanism rather than introducing Tailwind CSS, CSS modules, or `:root` hex overrides. Every modified view must pass `astryx doctor` and `pnpm lint`.
- **ASK (empowerment):** Use the existing Astryx theme seam and Playwright E2E seam rather than adding custom CSS frameworks or third-party visual-regression services.
- **Landing visual seam (R1.1):** Replace the placeholder SVG screenshot on `/` with a real captured product screenshot asset and refine section spacing/alignment and subtle entrance transitions without adding heavy shaders or external stock photos.
- **Dashboard & Board polish (R1.3, R1.4):** Unify chart and card heading typography on the Dashboard, and wire `Escape` key handling to abort active Kanban drag state before drop/mutation fires.
- **Seed consistency (R1.5):** Align the seeded "Getting started" project status with its open/completed task ratio while preserving deterministic seed counts and test invariants.

## Testing Decisions

- **Behavior-focused verification:** Test external behavior via Vitest (`seed.test.ts`, unit tests) and Playwright E2E (`landing.spec.ts`, `project.spec.ts`, `dashboard.spec.ts`, `home.spec.ts`, `chat.spec.ts`).
- **New assertions:**
  - `project.spec.ts`: Verify pressing `Escape` mid-drag cancels the card move and sends no `PATCH` request (`R1.4`).
  - `landing.spec.ts`: Verify the real product screenshot loads (`naturalWidth > 0`) with zero console errors at 375px and 1280px in both light and dark modes (`R1.1`).
  - `seed.test.ts`: Verify project status and task completion consistency (`R1.5`).
- **Full regression gate:** `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` and `astyx doctor`.

## Open Points

- None. All requirements are bounded by the existing Astryx theme and Playwright E2E seams.

## Out of Scope

- Migrating away from Astryx to Tailwind CSS or shadcn/ui.
- Adding 3D scenes, WebGL shaders, or external stock photography.
- Modifying backend API contracts (`packages/shared` / `apps/api`).

## Further Notes

- Absorbs the remaining Phase 1 UI follow-ups recorded in `.work/spec-index.md` (Kanban `Escape` cancel, seed "Getting started" status, Landing real capture, Dashboard heading consistency).
