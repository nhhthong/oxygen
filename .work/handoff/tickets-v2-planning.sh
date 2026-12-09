#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/oxygen"

set_tracker() {
  local file="$1"
  local num="$2"
  sed -i "s|\*\*Tracker:\*\* TBD|\*\*Tracker:\*\* https://github.com/$REPO/issues/$num|" "$file"
}

T76=$(gh api "repos/$REPO/issues" -f title="T-76: Cycles (Sprints) lifecycle, task assignment, and rollover" -f body="$(cat .work/tickets/v2-planning/01-T-76-cycles-lifecycle-rollover.md)" -f 'labels[]=feature' --jq '.number')
echo "T-76 -> #$T76"
set_tracker ".work/tickets/v2-planning/01-T-76-cycles-lifecycle-rollover.md" "$T76"

T77=$(gh api "repos/$REPO/issues" -f title="T-77: Cycle progress, burndown/scope, and velocity analytics" -f body="$(cat .work/tickets/v2-planning/02-T-77-cycle-analytics-charts.md)" -f 'labels[]=feature' --jq '.number')
echo "T-77 -> #$T77"
set_tracker ".work/tickets/v2-planning/02-T-77-cycle-analytics-charts.md" "$T77"

T78=$(gh api "repos/$REPO/issues" -f title="T-78: Timeline / Roadmap view (?view=timeline)" -f body="$(cat .work/tickets/v2-planning/03-T-78-timeline-roadmap-view.md)" -f 'labels[]=feature' --jq '.number')
echo "T-78 -> #$T78"
set_tracker ".work/tickets/v2-planning/03-T-78-timeline-roadmap-view.md" "$T78"

EPIC_BODY="Epic for Oxygen v2 Planning: Cycles/Sprints + rollover (\`R16.1\`), Burndown & Velocity Analytics (\`R16.2\`), and Timeline/Roadmap view (\`R16.3\`).

Part of #140.

- [ ] #$T76 T-76: Cycles (Sprints) lifecycle, task assignment, and rollover
- [ ] #$T77 T-77: Cycle progress, burndown/scope, and velocity analytics
- [ ] #$T78 T-78: Timeline / Roadmap view (?view=timeline)"

EPIC=$(gh api "repos/$REPO/issues" -f title="Epic: v2-planning (Cycles, Burndown/Velocity & Timeline)" -f body="$EPIC_BODY" -f 'labels[]=epic' --jq '.number')
echo "epic -> #$EPIC"
