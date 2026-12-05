# T-50: Audit cross-app spacing, focus indicators, and 375px/1280px Light and Dark responsiveness

**Type:** task
**Parent:** ui-polish
**Requirements:** R12.6
**Blocked by:** T-47, T-48, T-49
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/layout.tsx, apps/web/src/components/shell/AppFrame.tsx, apps/web/e2e/shell.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e && pnpm --filter @oxygen-pm/web exec astryx doctor --built apps/web` all exit 0 with zero horizontal overflow at 375px/1280px and visible focus indicators across Light/Dark
**Step:**
**Base:**
**Baseline:**

**What to build:** Perform the final cross-app UI/UX audit across Home, Tasks, Task Detail, Projects, and Settings to verify consistent spacing, visible keyboard focus indicators, and zero horizontal overflow at 375px and 1280px in both Light and Dark modes in a real browser.

- [ ] Keyboard focus indicators are visible across interactive controls in shell, lists, and forms
- [ ] Zero horizontal overflow at 375px and 1280px across core authenticated routes in Light and Dark modes
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`, and `astryx doctor --built apps/web` all pass

## Test plan (added by /dev:implement-ticket)

## Result
