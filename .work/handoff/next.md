# Next steps

State on 2026-12-07: epics up to `ui-polish` (T-1..T-50) are done and merged to `main`. Run `node .claude/skills/session-progress/state.mts` for the live view.

Uncommitted on `main`:
- Task editing, comments, attachments, local storage: tickets T-51..T-53.
- GitHub and Google sign-in, and the LLM model setting for DeepSeek and others: no ticket; each needs its own PR. DeepSeek has not been tried against the real service.

Next:
1. Publish `task-crud` to GitHub: `bash .work/handoff/tickets-task-crud.sh` (not run yet; creates public issues).
2. Split the uncommitted work into PRs, T-51 first.
3. Build T-54 (delete rule D-11) and T-55.
4. Cut tickets for the open follow-ups in `spec-index.md`.

Rules to keep: `docs/DECISIONS.md` and `.work/notes.md` bind new work. PRs stay under about 400 lines. CI must be green before merge.
