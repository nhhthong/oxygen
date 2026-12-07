# Next steps

State on 2026-12-07: epics up to `ui-polish` (T-1..T-50) plus `T-51`..`T-53` (`task-crud`) are verified and done on `main`. Run `node .claude/skills/session-progress/state.mts` for the live view.

Next:
1. Build `T-55` (#135, preselect viewed project in "New task") and `T-54` (#134, delete task per D-11), each in its own PR.
2. Cut tickets for the open follow-ups in `spec-index.md`.

Rules to keep: `docs/DECISIONS.md` and `.work/notes.md` bind new work. PRs stay under about 400 lines. CI must be green before merge.
