#!/usr/bin/env bash
# Creates the task-crud epic and its tickets on GitHub from .work/tickets/task-crud. Run once, from the repo root.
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

epic=$(gh issue create --repo "$repo" --label epic --title "Epic: Task CRUD" \
  --body "Create, read, update and delete tasks from the web app. Requirements: R13.1–R13.4." | sed 's#.*/##')

for f in .work/tickets/task-crud/*.md; do
  id=$(grep -oE 'T-[0-9]+' <<<"${f##*/}")
  title=$(head -1 "$f" | sed 's/^# //')
  type=$(sed -n 's/^\*\*Type:\*\* //p' "$f")
  n=$(gh issue create --repo "$repo" --label "$type" --title "$title" --body "$(body "$f" "$epic")" | sed 's#.*/##')
  num[$id]=$n
  gh api --method POST "repos/$repo/issues/$epic/sub_issues" -F sub_issue_id="$(db_id "$n")" >/dev/null
  for b in $(sed -n 's/^\*\*Blocked by:\*\* //p' "$f" | grep -oE 'T-[0-9]+' || true); do
    gh api --method POST "repos/$repo/issues/$n/dependencies/blocked_by" -F issue_id="$(db_id "${num[$b]}")" >/dev/null
  done
  echo "$id -> #$n"
done
echo "epic -> #$epic"
