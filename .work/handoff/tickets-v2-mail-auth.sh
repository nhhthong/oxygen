#!/usr/bin/env bash
# Creates the v2-mail-auth epic and its tickets on GitHub from .work/tickets/v2-mail-auth. Run once, from the repo root.
set -euo pipefail
repo=nhhthong/oxygen
declare -A num

db_id() { gh api "repos/$repo/issues/$1" --jq .id; }

body() { # <ticket file> <parent issue>
  python3 - "$1" "$2" <<'PY'
import re, sys
s = open(sys.argv[1]).read()
h = lambda n: re.search(rf'^\*\*{n}:\*\*[ \t]*(.*)$', s, re.M).group(1)
what = h('What to build')
criteria = '\n'.join(re.findall(r'^- \[ \] .*$', s, re.M))
out = [('Parent', '#' + sys.argv[2]), ('What to build', what), ('Requirements', h('Requirements')),
       ('New infrastructure', h('New infrastructure')), ('Files', h('Files')), ('Proof', h('Proof')),
       ('Acceptance criteria', criteria)]
print('\n\n'.join(f'## {k}\n{v}' for k, v in out))
PY
}

epic=$(gh api --method POST "repos/$repo/issues" \
  -f title="Epic: v2 Email Invitations & Password Reset" \
  -f body="Pluggable MailService (SMTP_URL + console fallback, Mailpit for testing per D-12), real password reset flow (R14.4), and real workspace email invitations + acceptance flow (R14.3). From Spec #140." \
  -f 'labels[]=epic' \
  --jq .number)

for f in .work/tickets/v2-mail-auth/*.md; do
  id=$(grep -oE 'T-[0-9]+' <<<"${f##*/}")
  title=$(head -1 "$f" | sed 's/^# //')
  type=$(sed -n 's/^\*\*Type:\*\* //p' "$f")
  n=$(gh api --method POST "repos/$repo/issues" \
    -f title="$title" \
    -f body="$(body "$f" "$epic")" \
    -f "labels[]=$type" \
    --jq .number)
  num[$id]=$n
  gh api --method POST "repos/$repo/issues/$epic/sub_issues" -F sub_issue_id="$(db_id "$n")" >/dev/null
  for b in $(sed -n 's/^\*\*Blocked by:\*\* //p' "$f" | grep -oE 'T-[0-9]+' || true); do
    gh api --method POST "repos/$repo/issues/$n/dependencies/blocked_by" -F issue_id="$(db_id "${num[$b]}")" >/dev/null
  done
  python3 - "$f" "https://github.com/$repo/issues/$n" <<'PY'
import sys
p, url = sys.argv[1], sys.argv[2]
txt = open(p).read()
if '**Tracker:**' not in txt:
    txt = txt.replace('**Status:**', f'**Tracker:** {url}\n**Status:**', 1)
    open(p, 'w').write(txt)
PY
  echo "$id -> #$n"
done
echo "epic -> #$epic"
