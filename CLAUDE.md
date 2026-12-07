# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly.
- If multiple interpretations exist, present them. Don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, name what's confusing. Resolve it with section 5 when it is a fact; ask when it is a decision.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it. Don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## 5. Resolve Ambiguity With Evidence

**Research first. Prove with a small experiment. Then choose.**

For each open question (library choice, API behavior, data shape, performance, UI layout):
1. Search the codebase first: existing patterns, dependencies, conventions. The answer that fits the codebase beats the "best" answer in general.
2. Research primary sources: official docs, source code, changelogs, issues. Cite them. Never invent APIs or versions.
3. If the question can be answered by running something, run it: a mock, a smoke test, or a throwaway prototype outside production code.
4. Choose the option that fits the codebase, state why in one or two lines, and note the rejected options.

Rules:
- Keep experiments small and disposable: in a scratch folder or a clearly named spike branch, never mixed into the change.
- Report what the experiment showed, including failures.
- Facts are yours to find. Decisions with product, cost, or irreversible impact go to the user, with your recommendation and the evidence.

## 6. Respect Settled Decisions

**Don't reopen what is decided. Record what you decide.**

- Read `docs/DECISIONS.md` before starting work. Follow it.
- If evidence shows a decision is wrong, stop and raise it with the evidence. Don't silently diverge.
- When a new decision is settled, add it to `docs/DECISIONS.md` in the same change.

## 7. Reuse Before Building

**The design system and shared contract come first.**

- UI: use an Astryx component or template before writing a custom one. Check the Astryx docs/CLI for props; don't guess them.
- Data: `packages/shared` zod schemas are the single source of truth for types, mocks, and validation. Never redefine a shape locally.
- User-visible strings go through i18n. No hard-coded text in components.

## 8. Prove It Runs

**"Should work" is not done.**

- Run typecheck, lint, and the relevant tests before calling a step done.
- For UI changes, open the page (Playwright) and check it renders with no console errors. Screenshot when the change is visual.
- Report the exact command and result. If something was skipped or failed, say so.

## 9. Small, Reversible Steps

**One verifiable step per commit.**

- Each commit does one thing and leaves the build green.
- Never commit secrets, `.env` files, or generated build output.
- Pin dependency versions; add a dependency only when it removes real work, and say why.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and open questions settled by evidence before implementation rather than by guesses after mistakes.

## Agent skills

### Issue tracker

GitHub Issues on `nhhthong/oxygen`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context. `GLOSSARY.md` and `docs/adr/` are not created yet; use `docs/DECISIONS.md` and `.work/notes.md`. See `docs/agents/domain.md`.

### Workflow

Mode `empowerment`, delivery by PR into `main`, notes in `.work/notes.md`. See `docs/agents/workflow.md`.

## Project

- Commands (repo root): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e` (Playwright builds and starts the web app). Run `pnpm --filter @oxygen-pm/api prisma:generate` after `schema.prisma` changes and `pnpm --filter @oxygen-pm/web exec next typegen` before standalone `typecheck`.
- Astryx usage guide for `apps/web`: `apps/web/AGENTS.md`. Look up components with `pnpm --filter @oxygen-pm/web exec astryx component <Name>`.

## Rule table

| Rule | Enforcer |
|---|---|
| Lock `Task` rows atomically (`FOR UPDATE OF t`) in mutating transactions (`updateTask`, `addComment`, `deleteTask`, attachment `confirm`) | `written only` |
| Read `await request.json()` before looking up mutable records (`findTask`) in MSW handlers | `written only` |
| Propagate `StorageService.delete` errors from storage adapters so callers log post-commit failures | `written only` |
