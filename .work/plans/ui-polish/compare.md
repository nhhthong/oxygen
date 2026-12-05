# Compare: ui-polish

## Rubric
1. **Coverage (0-5):** Every requirement (`R1.1`–`R1.6`) has a ticket whose `Proof` shows it done.
2. **Grounding (0-5):** Fewest assumptions with no source in `brief.md`.
3. **Risk first (0-5):** The riskiest unknown (Astryx theme extension compatibility with Next.js/Turbopack & `astryx doctor`) sits in the first ticket.
4. **Slices (0-5):** Each ticket is verifiable alone, fits one session, and stays under the ~400-line PR cap.
5. **Reuse (0-5):** Builds on existing Astryx components, seed tests, and Playwright specs instead of rebuilding.
6. **Visual verification (0-5):** Every UI/theme ticket verifies Light & Dark modes at 375px/1280px via Playwright or real browser check.

## Scores
| Criterion | Forward (`F1`–`F6`) | Backward (`B1`–`B6`) |
|---|---|---|
| Coverage | 5 | 5 |
| Grounding | 4 | 5 |
| Risk first | 4 | 4 |
| Slices | 5 | 5 |
| Reuse | 5 | 5 |
| Visual verification | 4 | 5 |
| **Total** | **27** | **29 (base)** |

## Comparison Table
| Row | Forward | Backward | Requirements | Action |
|---|---|---|---|---|
| **Both** | F3 | B3 | `R1.2` | Keep; move to **first** (`T-45`) as riskiest unknown (Astryx theme editor + `smoke.spec.ts` ink check) |
| **Both** | F1 | B1 | `R1.5` | Keep as `T-46` (no blockers; can run in parallel with `T-45`/`T-47`) |
| **Both** | F2 | B2 | `R1.4` | Keep as `T-47` (no blockers; isolated `KanbanBoard` interaction fix) |
| **Both** (Order conflict) | F4 (`F1, F3`) | B4 (`B3`) | `R1.3` | Keep as `T-48`; blocked by `T-45, T-46` so Dashboard progress reflects fixed seed |
| **Both** (Order conflict) | F5 (`F1, F3, F4`) | B5 (`B1, B3`) | `R1.1` | Keep as `T-49`; blocked by `T-45, T-46, T-48` so real product capture includes polished theme, seed, and dashboard, and fixes raw `<div>` in `SelfHost.tsx` |
| **Both** | F6 | B6 | `R1.6` | Keep as `T-50`; final cross-app 375px/1280px Light/Dark & focus audit blocked by `T-47, T-48, T-49` |

## Risks & Notes
- **T-45 (Riskiest unknown):** `astryx experimental theme editor` + `astryx doctor --built apps/web` compatibility and `smoke.spec.ts` exact `#000`/`#fff` ink assertions.
- **T-49:** `SelfHost.tsx` raw `<div>` must be replaced with Astryx layout primitives so `astryx doctor` passes.
- **Open points:** None (`0` unresolved contradictions).
