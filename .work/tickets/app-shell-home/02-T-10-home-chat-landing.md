# T-10: Home AI chat landing with suggested prompts and my nearest-due tasks

**Type:** feature
**Parent:** app-shell-home
**Requirements:** R6.1, R11.1, R1.3
**Blocked by:** T-9
**Status:** done
**Tracker:** #23
**New infrastructure:** seeded faker data set
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/src/components/home/ChatLanding.tsx, apps/web/src/components/home/MyTasks.tsx, apps/web/package.json, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/home.spec.ts
**Proof:** Vitest: the seed is deterministic (two runs equal) and has 1 workspace, 8 people, 4 projects, 110–130 tasks with comments and activity; every task passes the shared `Task` schema. Playwright: `/acme/home` shows the large prompt box, suggested prompts, and exactly 5 open tasks assigned to Ada sorted by due date (from `GET /api/workspaces/acme/tasks?assignee=me&status=open&sort=due&limit=5`); zero console errors.
**Step:** deliver
**Base:** a4c9d77
**Baseline:** green

**What to build:** Home greets the user with a large "ask anything" box (Astryx `ai-chat-landing`), a few suggested prompts, and their five nearest-due tasks.

- [x] Shared `Task`, `TaskPriority`, `TaskStatus` schemas (R1.3), statuses per project with the default set (R1.4 shape only)
- [x] Seeded faker set, fixed seed, built once per page load
- [x] Tasks list endpoint with assignee/status/sort/limit filters
- [x] Replaces the T-3 placeholder

## Test plan (added by /dev:implement-ticket)
Tier: light. Vitest: `task.test.ts` (schema, key, default statuses, list query) and `seed.test.ts` (deterministic, sizes, schemas, unique keys, Ada has ≥5 open dated tasks). Playwright: `home.spec.ts` checks the request query, the 5 rows in due order, the prompt box and suggestion fill; full suite for regressions.

## Result
ASK: diff ~650 lines, over the ~400 cap: split? -> two PRs under this ticket: (1) Task schema, seed, tasks endpoint (`Part of #23`); (2) Home chat landing UI (`Closes #23`).
D-4: task status shape and faker seed (see notes).
Goal: Home greets with the `ai-chat-landing` prompt box, suggested prompts and my 5 nearest-due open tasks.
- PR 1: shared Task schemas, seed (120 tasks), `GET /api/workspaces/:slug/tasks`.
- PR 2: `ChatLanding` (centered ChatComposer + compact prompt chips that fill the box), `MyTasks` (List, due badges, overdue marked), Home page keeps the unknown-workspace state.
- Proof: `pnpm lint` 0 problems; `pnpm typecheck` ok; `pnpm test` 73 passed (shared 64, web 9); `pnpm exec playwright test` 37 passed. VERIFIED.
- Sending a message is a no-op until T-11.
- ClickableCard content covers its invisible button: e2e clicks the card heading, as a user would.
Applied: test-plan (light), self-review. skip: review-code: tier light.
