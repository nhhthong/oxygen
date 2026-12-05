# T-49: Polish Landing page rhythm, equal edges, subtle motion, and real product screenshot

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.1
**Blocked by:** T-45, T-46, T-48
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/public/landing/screenshot.png, apps/web/public/landing/screenshot.svg, apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx, apps/web/src/components/landing/Footer.tsx, apps/web/e2e/landing.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/landing.spec.ts` passes with `naturalWidth > 0` on the real screenshot and `overflow <= 0` at 375px/1280px in Light/Dark, and `astryx doctor --built apps/web` exits 0
**Step:**
**Base:**
**Baseline:**

**What to build:** Apply `taste-skill` editorial craft to `/` by replacing the placeholder `screenshot.svg` with a real captured product screenshot (reflecting the tuned theme and consistent seed), aligning section edges and spacing rhythm, replacing the raw `<div>` in `SelfHost.tsx` with Astryx primitives, and adding subtle `prefers-reduced-motion`-safe entrance motion.

- [ ] `/landing/screenshot.svg` is replaced by a real captured product screenshot that loads cleanly (`naturalWidth > 0`)
- [ ] Landing sections have equal left/right container edges, balanced rhythm, and `prefers-reduced-motion`-respecting entrance motion
- [ ] Raw `<div>` in `SelfHost.tsx` is replaced with Astryx layout primitives (`astryx doctor --built apps/web` exits 0)
- [ ] `e2e/landing.spec.ts` passes at 375px and 1280px in Light and Dark modes

## Test plan (added by /dev:implement-ticket)

## Result
