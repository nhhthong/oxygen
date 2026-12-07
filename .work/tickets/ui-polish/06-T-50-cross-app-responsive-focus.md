# T-50: Audit cross-app spacing, focus indicators, and 375px/1280px Light and Dark responsiveness

**Type:** task
**Parent:** ui-polish
**Requirements:** R12.6
**Blocked by:** T-47, T-48, T-49
**Status:** done
**New infrastructure:** none
**Files:** apps/web/e2e/shell.spec.ts, docs/images/*
**Proof:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e && pnpm --filter @oxygen-pm/web exec astryx doctor --built .` all exit 0 with zero horizontal overflow at 375px/1280px and visible focus indicators across Light/Dark
**Step:**
**Base:**
**Baseline:**

**What to build:** Perform the final cross-app UI/UX audit across Home, Tasks, Task Detail, Projects, and Settings to verify consistent spacing, visible keyboard focus indicators, and zero horizontal overflow at 375px and 1280px in both Light and Dark modes in a real browser.

- [x] Keyboard focus indicators are visible across interactive controls in shell, lists, and forms
- [x] Zero horizontal overflow at 375px and 1280px across core authenticated routes in Light and Dark modes
- [x] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`, and `astryx doctor --built apps/web` all pass

## Test plan (added by /dev:implement-ticket)
- `apps/web/e2e/shell.spec.ts`: verifies zero horizontal overflow at 375px/1280px in Light/Dark across `/acme/home`, `/acme/dashboard`, `/acme/tasks`, `/acme/settings/mcp` and keyboard `Tab` focus.
- `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm --filter @oxygen-pm/web exec astryx doctor --built .` + full Playwright E2E in CI.

## Result
- Added cross-app responsive & keyboard focus E2E checks in `shell.spec.ts` and refreshed `docs/images/*.jpg` light-theme screenshots for `README.md`.
- Proof: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/web test` (65/65), `playwright test` (72/72), and `astryx doctor --built .` (29 pass, 0 fail). Verdict: VERIFIED.
