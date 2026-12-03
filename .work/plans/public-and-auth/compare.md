# Compare: public-and-auth

## Rubric (written before drafts)
Score each criterion 1–5.
- Coverage: every requirement has a ticket whose Proof shows it done.
- Grounding: fewest assumptions without a source in the brief.
- Risk first: riskiest unknowns (Astryx beta + Next 16 + StyleX build, next-intl with App Router, MSW in Next App Router) in the first tickets.
- Slices: each ticket verifiable alone, one session, under ~400 changed lines.
- Reuse: builds on Astryx templates/components instead of custom UI.
- Contract placement: MSW + zod + TanStack Query arrive with the first ticket that calls an API, not before.

## Scores (1–5)
| Criterion | Forward | Backward |
|---|---|---|
| Coverage | 4 | 5 |
| Grounding | 3 | 5 (checked npm: Astryx 0.7.17 published, clone 0.7.18; `template-icons` private) |
| Risk first | 3 (MSW risk in F3 with largest form) | 5 (MSW proven on smallest page, B2) |
| Slices | 4 | 5 |
| Reuse | 4 | 5 (CLI template copy at pinned version) |
| Contract placement | 5 | 5 |
Base: **backward** (29 vs 23).

## Rows
- Both (6): F1=B1, F2=B8, F4=B5, F5=B6, F6=B7, F7=B2. Keep.
- Backward only (1): B3 home placeholder before login. Added: login and onboarding both end at `/[ws]/home`, so it must exist first.
- Forward only (0).
- Order conflicts (2):
  - Forward puts the contract + MSW in login (F3). Backward puts them in forgot-password (B2). Kept B2: the smallest request → response → screen proves the MSW + App Router risk first.
  - Forward cuts verify-email as a `/verify-email` route. Backward makes it a state of `/signup`. Kept the state: the settled route table has no such route.
- Folded from forward: none needed; F2's "no pricing link" is already in B8's proof.

## Assumption conflicts → settled in the ticket that meets them (source silent)
- Locale without URL prefix (both agree) → T-1.
- verify-email as a `/signup` state → T-5.
- Slug format and reserved names → T-3.
- MSW in production builds too (no backend in phase 1) → T-2.

## Risks
- T-1: Astryx 0.7.17 dist on Next 16 + React 19; CLI template copy must rewrite `@astryxdesign/template-icons` imports. Watch: build errors, missing icons.
- T-2: MSW worker start race in App Router. Watch: first request unhandled, console errors in `next start`.
- T-4/T-7: MSW state in page memory, so a full reload logs out. Watch: tests must navigate client-side.

Two-way: ran. Backward added the home placeholder; nothing dropped; the contract moved from login to forgot-password, and verify-email became a `/signup` state.
