# Next steps

State: phase 1 (front-end, mock data) is done. 32 tickets, all `done`, all merged to `main`. Run `node .claude/skills/session-progress/state.mts` for the live view.

1. Backend. Run `/dev:plan-tickets` for the `backend` epic (R0.7–R0.10, R2.1, R2.2). Prototype the Better Auth and NestJS integration first (see Infrastructure in `spec-index.md`).
2. Fold in the follow-ups listed at the end of `spec-index.md`. Membership checks come first; the API must enforce them.
3. Repo hygiene: delete merged remote branches (see N-5), or enable "Automatically delete head branches".

Rules to keep: `docs/DECISIONS.md` and `.work/notes.md` (D-1…D-8) bind new work. PRs stay under about 400 lines. CI must be green before merge.
