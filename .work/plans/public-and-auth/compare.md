# Compare: public-and-auth

## Rubric (written before drafts)
Score each criterion 1–5.
- Coverage: every requirement has a ticket whose Proof shows it done.
- Grounding: fewest assumptions without a source in the brief.
- Risk first: riskiest unknowns (Astryx beta + Next 16 + StyleX build, next-intl with App Router, MSW in Next App Router) in the first tickets.
- Slices: each ticket verifiable alone, one session, under ~400 changed lines.
- Reuse: builds on Astryx templates/components instead of custom UI.
- Contract placement: MSW + zod + TanStack Query arrive with the first ticket that calls an API, not before.
