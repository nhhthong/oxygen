# Compare: work-tracking

## Rubric (written before the drafts)
- Coverage: every requirement in the brief (R1.1–R1.4, R3.3 quick create, R8.1, R8.2, R9.1–R9.7) has a ticket whose Proof shows it done.
- Grounding: fewest assumptions with no source in the brief.
- Risk first: the riskiest unknown (Astryx kanban drag and drop, table-filter/grouped composition, drawer-vs-page routing for task detail) sits in the first tickets.
- Slices: each ticket verifiable alone, one session, under ~400 changed lines.
- Reuse: builds on existing seed, handlers, useTasks, AppFrame, PlaceholderPage instead of rebuilding.
- Contract growth: Project/Task schema extensions land once, in the first ticket that needs each field, with no later reshaping.
