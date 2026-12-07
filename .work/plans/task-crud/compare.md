# task-crud: comparison

## Rubric (written before either draft; 0-2 per line)
- Coverage: every requirement R13.1-R13.4 has a ticket whose Proof shows it done.
- Grounding: fewest assumptions with no source in the brief.
- Risk first: the riskiest unknown sits in the first tickets.
- Slices: each ticket is verifiable alone, fits one session, stays under the PR size cap.
- Reuse: builds on what the code already has.
- Delete safety: who may delete is enforced in the API, stored bytes are cleaned up, and the user confirms.

## Scores
| Criterion | Forward | Backward |
|---|---|---|
| Coverage | 2 | 2 |
| Grounding | 1 | 1 |
| Risk first | 2 | 2 |
| Slices | 2 | 2 |
| Reuse | 2 | 2 |
| Delete safety | 1 | 2 |

Base: backward (11 vs 10). It keeps file cleanup inside the delete ticket and includes `next.config.ts`.

## Rows
- Both: 5 of 5 merged tickets. F1=B1 (T-51), F2+F3=B2 (T-52), F4=B3 (T-53), F5+F6=B4 (T-54), F7=B5 (T-55).
- Backward only / Forward only: none.
- Cut differences: comments moved from the field-edit ticket to the attachment ticket (backward cut); F6 folded into T-54, so no merged state leaves files behind.
- Order conflicts: F2 blocked by F1 dropped (field edits need no storage). T-54 keeps both T-51 (storage delete) and T-52 (same `TaskDetail.tsx` diff).

## Open points
- Who may delete and hard or soft delete: source silent; proposal and ASK in T-54.
- What a Guest may write: outside this epic.

## Risks
- T-51: near the 400-line cap; shares files with unrelated hunks.
- T-51 to T-53: build each branch in a clean worktree and prove it on fresh volumes (see the tickets).
- T-54: permanent delete; the mock reuses the highest deleted number today.
