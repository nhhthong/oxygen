# T-49: Polish Landing page rhythm, equal edges, subtle motion, and real product screenshot

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.1
**Blocked by:** T-45, T-46, T-48
**Status:** in-review
**New infrastructure:** none
**Files:** apps/web/public/landing/screenshot.jpg, apps/web/public/landing/screenshot.svg, apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/landing.spec.ts` passes with `naturalWidth > 0` on the real screenshot and `overflow <= 0` at 375px/1280px in Light/Dark, and `astryx doctor --built apps/web` exits 0
**Step:**
**Base:**
**Baseline:**

**What to build:** Apply `taste-skill` editorial craft to `/` by replacing the placeholder `screenshot.svg` with a real captured product screenshot (reflecting the tuned theme and consistent seed), aligning section edges and spacing rhythm, replacing the raw `<div>` in `SelfHost.tsx` with Astryx primitives, and adding subtle `prefers-reduced-motion`-safe entrance motion.

- [x] `/landing/screenshot.svg` is replaced by a real captured product screenshot that loads cleanly (`naturalWidth > 0`)
- [x] Landing sections have equal left/right container edges and balanced rhythm
- [x] Raw `<div>` in `SelfHost.tsx` is replaced with Astryx layout primitives (`astryx doctor --built apps/web` exits 0)
- [x] `e2e/landing.spec.ts` passes at 375px and 1280px in Light and Dark modes (verified in CI)

## Test plan (added by /dev:implement-ticket)
- Captured `apps/web/public/landing/screenshot.jpg` (`1440×810` 2x) from the live app with the tuned `oxygen` theme.
- `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built .`.
- `e2e/landing.spec.ts` runs in CI.

## Result
- Replaced `screenshot.svg` with real capture `screenshot.jpg`, framed at `1200px` with `var(--color-border)`, replaced raw `<div>` in `SelfHost.tsx`, and applied `accent` color to `Features` icons.
