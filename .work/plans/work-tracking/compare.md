# Compare: work-tracking

## Rubric (written before the drafts)
- Coverage: every requirement in the brief (R1.1–R1.4, R3.3 quick create, R8.1, R8.2, R9.1–R9.7) has a ticket whose Proof shows it done.
- Grounding: fewest assumptions with no source in the brief.
- Risk first: the riskiest unknown (Astryx kanban drag and drop, table-filter/grouped composition, drawer-vs-page routing for task detail) sits in the first tickets.
- Slices: each ticket verifiable alone, one session, under ~400 changed lines.
- Reuse: builds on existing seed, handlers, useTasks, AppFrame, PlaceholderPage instead of rebuilding.
- Contract growth: Project/Task schema extensions land once, in the first ticket that needs each field, with no later reshaping.

## Scores (1–3)
| | Forward | Backward |
|---|---|---|
| Coverage | 3 | 3 |
| Grounding | 3 (read the code) | 2 (did not read the code) |
| Risk first | 2 | 2 |
| Slices | 3 | 2 (B1 is contract-only; B7 at cap risk) |
| Reuse | 3 (client-side filters reuse useTasks) | 2 (server-side filter params) |
| Contract growth | 3 | 3 |
Base: forward (17 vs 14).

## Rows
- Both (10): F1/B1+B2 table, F2/B2 grid+filter, F3/B3, F4/B4+B5, F5/B6, F6+F7/B7, F8+F9/B10, F10/B8, F11/B9, F12/B11.
- Backward only: handler Vitest for projects/members (folded into T-12); board card opens the drawer (added to T-15/T-17 proof).
- Forward only: none dropped.
- Order conflict: filtering server-side (B4) vs client-side (F5). Kept client-side: 120 rows, unit-testable helpers, reused by the project page. B4's task-detail endpoint moves into the detail ticket.

## Merge
Reordered riskiest unknown first within dependencies: intercepting-route drawer (F11) and kanban drag and drop (F9) move ahead of filters, grouping and bulk edit.
Final: T-12 F1, T-13 F4, T-14 F10, T-15 F11, T-16 F8, T-17 F9, T-18 F5, T-19 F6, T-20 F7, T-21 F2, T-22 F3, T-23 F12.

## Risks
- T-15: Next intercepting + parallel routes under the `[ws]` client layout; fallback `?task=` drawer, recorded in DECISIONS.md.
- T-17: kanban-board drag and drop under Playwright; fall back to keyboard drag in the test.
- T-12: largest contract change; split the members endpoint out if over the cap.
