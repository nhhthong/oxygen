#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/oxygen"

create_issue() {
  local title="$1"
  local body="$2"
  gh api --method POST "repos/$REPO/issues" -f title="$title" -f body="$body" --jq '.number'
}

epic=$(create_issue "Epic: UI/UX & Astryx Theme Polish" "Parent spec: #114 (.work/spec-ui-polish.md)

Requirements: R12.1–R12.6

## Summary
Apply \`taste-skill\` editorial craft to the Landing page and \`ui-ux-pro-max-skill\` UX/design-system hierarchy through an extended Astryx theme, while resolving the Phase 1 UI follow-ups (Kanban Escape drag cancel, Getting started seed status, Dashboard heading consistency, real Landing capture).")
echo "Epic: #$epic"

t45=$(create_issue "T-45: Tune Astryx theme palette, typography, radius, and spacing for Light and Dark modes" "## Parent
#$epic (ui-polish)

## What to build
Extend \`@astryxdesign/theme-neutral\` using Astryx's theme system (\`astryx experimental theme editor\`) to tune surface contrast, typography hierarchy, border radius, and spacing across Light and Dark modes without \`:root\` hex overrides or Tailwind.

## Requirements
R12.2

## New infrastructure
none

## Files
apps/web/src/app/providers.tsx, apps/web/src/app/globals.css, apps/web/src/theme/*, apps/web/e2e/smoke.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/web build && pnpm --filter @oxygen-pm/web exec astryx doctor --built apps/web && pnpm --filter @oxygen-pm/web exec playwright test e2e/smoke.spec.ts\` passes in Light and Dark modes

## Acceptance criteria
- [ ] Extended Astryx theme defines tuned Light and Dark tokens (surfaces, ink contrast, radius, spacing) and is wired in \`apps/web\`
- [ ] \`astryx experimental theme editor show\` PNGs are inspected visually for Light and Dark component contrast
- [ ] \`pnpm --filter @oxygen-pm/web build\` and \`astryx doctor --built apps/web\` exit 0 with no raw \`#hex\`/\`px\` overrides
- [ ] \`e2e/smoke.spec.ts\` passes in Light and Dark modes

## Blocked by
None (can start immediately)")
echo "T-45: #$t45"

t46=$(create_issue "T-46: Align Getting started demo seed status with task completion" "## Parent
#$epic (ui-polish)

## What to build
Fix the demo workspace seed so the \`\"Getting started\"\` project's status matches its actual task completion ratio while preserving all existing deterministic seed invariants (120 tasks, 3 represented non-archived statuses, Ada's 5+ open due-dated tasks, and \`OXY\` having at least 2 \`Todo\` tasks).

## Requirements
R12.5

## New infrastructure
none

## Files
apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts

## Proof
\`pnpm --filter @oxygen-pm/web test\` passes deterministic seed and status-to-completion invariant checks on \`seed.test.ts\`

## Acceptance criteria
- [ ] \`\"Getting started\"\` (\`p_gs\`) status in the seed matches its task completion ratio (no longer \`completed\` at 7%)
- [ ] \`seed.test.ts\` asserts status-to-completion consistency alongside existing deterministic invariants
- [ ] \`pnpm --filter @oxygen-pm/web test\` passes

## Blocked by
None (can start immediately)")
echo "T-46: #$t46"

t47=$(create_issue "T-47: Cancel Kanban card drag on Escape without mutating status" "## Parent
#$epic (ui-polish)

## What to build
Allow users on the Kanban board to press \`Escape\` during an active card drag to abort the drag cleanly, restoring the card to its original column without applying any status move.

## Requirements
R12.4

## New infrastructure
none

## Files
apps/web/src/components/projects/KanbanBoard.tsx, apps/web/e2e/project.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts\` passes a drag-then-Escape test confirming the card stays in its original column and no status change is applied

## Acceptance criteria
- [ ] Pressing \`Escape\` while dragging a card in \`KanbanBoard\` cancels the drag, cleans up window listeners, and leaves the card's status unchanged
- [ ] \`e2e/project.spec.ts\` covers drag-then-\`Escape\` cancellation and verifies no status mutation occurs
- [ ] \`pnpm --filter @oxygen-pm/web exec playwright test e2e/project.spec.ts\` passes

## Blocked by
None (can start immediately)")
echo "T-47: #$t47"

t48=$(create_issue "T-48: Unify Dashboard heading hierarchy and add clear empty and loading states" "## Parent
#$epic (ui-polish)

## What to build
Align heading typography across all Dashboard stat cards, charts, and the project progress card, and provide clear loading and empty states when metrics or activity arrays are empty (with full \`en\` and \`vi\` translation parity).

## Requirements
R12.3

## New infrastructure
none

## Files
apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/components/dashboard/StatCards.tsx, apps/web/src/components/dashboard/StatusChart.tsx, apps/web/src/components/dashboard/ProjectProgressChart.tsx, apps/web/src/components/dashboard/WorkloadChart.tsx, apps/web/src/components/dashboard/RecentActivity.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/dashboard.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/web exec playwright test e2e/dashboard.spec.ts\` passes heading consistency, loading state, and empty-state assertions, and \`astryx doctor --built apps/web\` exits 0

## Acceptance criteria
- [ ] Dashboard stat cards, charts, and project progress card use a consistent heading hierarchy
- [ ] Dashboard renders clear loading and empty states when workspace metrics or activity are empty
- [ ] \`en.json\` and \`vi.json\` stay in key parity (\`messages.test.ts\` passes)
- [ ] \`e2e/dashboard.spec.ts\` passes and \`astryx doctor --built apps/web\` exits 0

## Blocked by
- #$t45 (T-45)
- #$t46 (T-46)")
echo "T-48: #$t48"

t49=$(create_issue "T-49: Polish Landing page rhythm, equal edges, subtle motion, and real product screenshot" "## Parent
#$epic (ui-polish)

## What to build
Apply \`taste-skill\` editorial craft to \`/\` by replacing the placeholder \`screenshot.svg\` with a real captured product screenshot (reflecting the tuned theme and consistent seed), aligning section edges and spacing rhythm, replacing the raw \`<div>\` in \`SelfHost.tsx\` with Astryx primitives, and adding subtle \`prefers-reduced-motion\`-safe entrance motion.

## Requirements
R12.1

## New infrastructure
none

## Files
apps/web/public/landing/screenshot.png, apps/web/public/landing/screenshot.svg, apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx, apps/web/src/components/landing/Footer.tsx, apps/web/e2e/landing.spec.ts

## Proof
\`pnpm --filter @oxygen-pm/web exec playwright test e2e/landing.spec.ts\` passes with \`naturalWidth > 0\` on the real screenshot and \`overflow <= 0\` at 375px/1280px in Light/Dark, and \`astryx doctor --built apps/web\` exits 0

## Acceptance criteria
- [ ] \`/landing/screenshot.svg\` is replaced by a real captured product screenshot that loads cleanly (\`naturalWidth > 0\`)
- [ ] Landing sections have equal left/right container edges, balanced rhythm, and \`prefers-reduced-motion\`-respecting entrance motion
- [ ] Raw \`<div>\` in \`SelfHost.tsx\` is replaced with Astryx layout primitives (\`astryx doctor --built apps/web\` exits 0)
- [ ] \`e2e/landing.spec.ts\` passes at 375px and 1280px in Light and Dark modes

## Blocked by
- #$t45 (T-45)
- #$t46 (T-46)
- #$t48 (T-48)")
echo "T-49: #$t49"

t50=$(create_issue "T-50: Audit cross-app spacing, focus indicators, and 375px/1280px Light and Dark responsiveness" "## Parent
#$epic (ui-polish)

## What to build
Perform the final cross-app UI/UX audit across Home, Tasks, Task Detail, Projects, and Settings to verify consistent spacing, visible keyboard focus indicators, and zero horizontal overflow at 375px and 1280px in both Light and Dark modes in a real browser.

## Requirements
R12.6

## New infrastructure
none

## Files
apps/web/src/app/[ws]/layout.tsx, apps/web/src/components/shell/AppFrame.tsx, apps/web/e2e/shell.spec.ts, apps/web/e2e/smoke.spec.ts

## Proof
\`pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e && pnpm --filter @oxygen-pm/web exec astryx doctor --built apps/web\` all exit 0 with zero horizontal overflow at 375px/1280px and visible focus indicators across Light/Dark

## Acceptance criteria
- [ ] Keyboard focus indicators are visible across interactive controls in shell, lists, and forms
- [ ] Zero horizontal overflow at 375px and 1280px across core authenticated routes in Light and Dark modes
- [ ] \`pnpm lint\`, \`pnpm typecheck\`, \`pnpm test\`, \`pnpm build\`, \`pnpm e2e\`, and \`astryx doctor --built apps/web\` all pass

## Blocked by
- #$t47 (T-47)
- #$t48 (T-48)
- #$t49 (T-49)")
echo "T-50: #$t50"
