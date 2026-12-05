# T-45: Tune Astryx theme palette, typography, radius, and spacing for Light and Dark modes

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.2
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/app/providers.tsx, apps/web/src/app/globals.css, apps/web/src/theme/*, apps/web/e2e/smoke.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built apps/web && pnpm --filter @oxygen-pm/web exec playwright test e2e/smoke.spec.ts` passes in Light and Dark modes
**Step:**
**Base:**
**Baseline:**

**What to build:** Extend `@astryxdesign/theme-neutral` using Astryx's theme system (`astryx experimental theme editor`) to tune surface contrast, typography hierarchy, border radius, and spacing across Light and Dark modes without `:root` hex overrides or Tailwind.

- [ ] Extended Astryx theme defines tuned Light and Dark tokens (surfaces, ink contrast, radius, spacing) and is wired in `apps/web`
- [ ] `astryx experimental theme editor show` PNGs are inspected visually for Light and Dark component contrast
- [ ] `pnpm --filter @oxygen-pm/web build` and `astryx doctor --built apps/web` exit 0 with no raw `#hex`/`px` overrides
- [ ] `e2e/smoke.spec.ts` passes in Light and Dark modes

## Test plan (added by /dev:implement-ticket)

## Result
