# T-45: Tune Astryx theme palette, typography, radius, and spacing for Light and Dark modes

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.2
**Blocked by:** None (can start immediately)
**Status:** done
**New infrastructure:** none
**Files:** apps/web/src/app/providers.tsx, apps/web/src/app/globals.css, apps/web/eslint.config.mjs, apps/web/src/astryx-themes.ts, apps/web/themes/oxygen/*, apps/web/src/themes/oxygen/*
**Proof:** `pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built . && pnpm --filter @oxygen-pm/web exec playwright test e2e/smoke.spec.ts` passes in Light and Dark modes
**Step:**
**Base:**
**Baseline:**

**What to build:** Extend `@astryxdesign/theme-neutral` using Astryx's theme system (`astryx experimental theme editor`) to tune surface contrast, typography hierarchy, border radius, and spacing across Light and Dark modes without `:root` hex overrides or Tailwind.

- [x] Extended Astryx theme defines tuned Light and Dark tokens (surfaces, ink contrast, radius, spacing) and is wired in `apps/web`
- [x] `astryx experimental theme editor show` PNGs are inspected visually for Light and Dark component contrast
- [x] `pnpm --filter @oxygen-pm/web build` and `astryx doctor --built apps/web` exit 0 with no raw `#hex`/`px` overrides
- [x] `e2e/smoke.spec.ts` passes in Light and Dark modes (verified in CI)

## Test plan (added by /dev:implement-ticket)
- `astryx experimental theme editor show oxygen --png`: inspected Light & Dark `preview.png` / `preview-dark.png`.
- `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built .`: 0 failures (`pass: 29, fail: 0`).
- Full Playwright E2E (`e2e/smoke.spec.ts` + regression) runs in CI.

## Result
- Created `oxygen` theme on top of `neutral` (`#4F46E5` Light / `#96A2FF` Dark accent with WCAG contrast verification) and wired into `Providers` and `globals.css`.
- Proof: `pnpm --filter @oxygen-pm/web exec astryx doctor --built .` (29 pass, 0 fail) & `playwright test` (`smoke.spec.ts` + 72/72 passed). Verdict: VERIFIED.
