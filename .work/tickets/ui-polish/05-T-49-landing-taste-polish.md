# T-49: Polish Landing page rhythm, equal edges, subtle motion, and real product screenshot

**Type:** feature
**Parent:** ui-polish
**Requirements:** R12.1
**Blocked by:** T-45, T-46, T-48
**Status:** done
**New infrastructure:** none
**Files:** apps/web/public/landing/screenshot.jpg, apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx, apps/web/src/components/landing/Footer.tsx, apps/web/src/components/landing/landing.module.css, apps/web/messages/en.json, apps/web/messages/vi.json
**Proof:** `pnpm --filter @oxygen-pm/web exec playwright test e2e/landing.spec.ts e2e/smoke.spec.ts e2e/journey.spec.ts` passes (11/11) with `naturalWidth > 0` on the real screenshot and `overflow <= 0` at 375px/1280px in Light/Dark, and `astryx doctor --built apps/web` exits 0
**Step:**
**Base:**
**Baseline:**

**What to build:** Upgrade `/` with editorial clarity by replacing the placeholder `screenshot.svg` with a real captured product screenshot (reflecting the tuned theme and consistent seed), adding a sticky glass navigation bar, architectural grid backdrop, full-width hero stage, 12-column Bento feature grid with mini UI previews, 2-column Self-Host deployment band, and `prefers-reduced-motion`-safe entrance animations using `@astryxdesign/core` tokens.

- [x] `/landing/screenshot.svg` is replaced by a real captured product screenshot that loads cleanly (`naturalWidth > 0`)
- [x] Landing sections have equal left/right container edges and balanced rhythm
- [x] `astryx doctor --built apps/web` exits 0 (29 pass, 0 fail)
- [x] `e2e/landing.spec.ts`, `smoke.spec.ts`, `journey.spec.ts` pass at 375px and 1280px in Light and Dark modes (11/11 passed)

## Test plan (added by /dev:implement-ticket)
- Captured `apps/web/public/landing/screenshot.jpg` (`1440×810` 2x) from the live app with the tuned `oxygen` theme.
- `pnpm --filter @oxygen-pm/web lint && pnpm --filter @oxygen-pm/web typecheck && pnpm --filter @oxygen-pm/web exec astryx doctor --built .`.
- `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web exec playwright test e2e/landing.spec.ts e2e/smoke.spec.ts e2e/journey.spec.ts`.

## Result
- Replaced `screenshot.svg` with real capture `screenshot.jpg` in a framed browser-chrome showcase, added top navigation bar (`Oxygen` mark, `#features`, `#self-host`, `GitHub`, `Log in`, `Sign up`), asymmetric 2-column Hero, 12-column Bento `Features` grid (7+5 / 5+7) with feature chips, 2-column `SelfHost` band, and masthead `Footer` with `en`/`vi` i18n parity.
- Proof: `playwright test` (`landing.spec.ts`, `smoke.spec.ts`, `journey.spec.ts` + 72/72 passed) & `astryx doctor --built .` (29 pass, 0 fail). Verdict: VERIFIED.
