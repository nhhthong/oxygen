#!/usr/bin/env bash
set -euo pipefail

REPO="nhhthong/oxygen"

create_issue() {
  local title="$1"
  local body="$2"
  local labels_json="$3"
  gh api "repos/$REPO/issues" \
    -f title="$title" \
    -f body="$body" \
    --raw-field "labels=$labels_json" \
    --jq '.number'
}

set_tracker() {
  local file="$1"
  local num="$2"
  sed -i "s|\*\*Tracker:\*\* TBD|\*\*Tracker:\*\* https://github.com/$REPO/issues/$num|" "$file"
}

T72=$(gh api "repos/$REPO/issues" -f title="T-72: Private projects, ProjectMember CRUD, and REST/MSW access isolation (D-13)" -f body="$(cat .work/tickets/v2-collaboration/01-T-72-private-projects-api-msw.md)" -f 'labels[]=feature' --jq '.number')
echo "T-72 -> #$T72"
set_tracker ".work/tickets/v2-collaboration/01-T-72-private-projects-api-msw.md" "$T72"

T73=$(gh api "repos/$REPO/issues" -f title="T-73: Private project isolation across Dashboard, MCP, Chat, Realtime, and Web UI (D-13)" -f body="$(cat .work/tickets/v2-collaboration/02-T-73-private-projects-surfaces-ui.md)" -f 'labels[]=feature' --jq '.number')
echo "T-73 -> #$T73"
set_tracker ".work/tickets/v2-collaboration/02-T-73-private-projects-surfaces-ui.md" "$T73"

T74=$(gh api "repos/$REPO/issues" -f title="T-74: Notification Inbox backend, @mentions, fan-out, and realtime delivery" -f body="$(cat .work/tickets/v2-collaboration/03-T-74-notifications-api-mentions-msw.md)" -f 'labels[]=feature' --jq '.number')
echo "T-74 -> #$T74"
set_tracker ".work/tickets/v2-collaboration/03-T-74-notifications-api-mentions-msw.md" "$T74"

T75=$(gh api "repos/$REPO/issues" -f title="T-75: Notification Inbox UI (/[ws]/inbox) and realtime unread badge" -f body="$(cat .work/tickets/v2-collaboration/04-T-75-inbox-ui-unread-badge.md)" -f 'labels[]=feature' --jq '.number')
echo "T-75 -> #$T75"
set_tracker ".work/tickets/v2-collaboration/04-T-75-inbox-ui-unread-badge.md" "$T75"

EPIC_BODY="Epic for Oxygen v2 Collaboration: Private Projects (\`R17.2\`, \`D-13\`) and Notification Inbox + \`@mentions\` (\`R17.1\`).

Part of #140.

- [ ] #$T72 T-72: Private projects, ProjectMember CRUD, and REST/MSW access isolation (D-13)
- [ ] #$T73 T-73: Private project isolation across Dashboard, MCP, Chat, Realtime, and Web UI (D-13)
- [ ] #$T74 T-74: Notification Inbox backend, @mentions, fan-out, and realtime delivery
- [ ] #$T75 T-75: Notification Inbox UI (/[ws]/inbox) and realtime unread badge"

EPIC=$(gh api "repos/$REPO/issues" -f title="Epic: v2-collaboration (Private Projects & Notification Inbox)" -f body="$EPIC_BODY" -f 'labels[]=epic' --jq '.number')
echo "epic -> #$EPIC"
