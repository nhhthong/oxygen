# T-10: Home AI chat landing with suggested prompts and my nearest-due tasks

**Type:** feature
**Parent:** app-shell-home
**Requirements:** R6.1, R11.1, R1.3
**Blocked by:** T-9
**Status:** ready
**Tracker:** #23
**New infrastructure:** seeded faker data set
**Files:** packages/shared/src/task.ts, packages/shared/src/task.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/seed.ts, apps/web/src/mocks/seed.test.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/tasks.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/tasks.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/src/components/home/ChatLanding.tsx, apps/web/src/components/home/MyTasks.tsx, apps/web/package.json, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/home.spec.ts
**Proof:** Vitest: the seed is deterministic (two runs equal) and has 1 workspace, 8 people, 4 projects, 110–130 tasks with comments and activity; every task passes the shared `Task` schema. Playwright: `/acme/home` shows the large prompt box, suggested prompts, and exactly 5 open tasks assigned to Ada sorted by due date (from `GET /api/workspaces/acme/tasks?assignee=me&status=open&sort=due&limit=5`); zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Home greets the user with a large "ask anything" box (Astryx `ai-chat-landing`), a few suggested prompts, and their five nearest-due tasks.

- [ ] Shared `Task`, `TaskPriority`, `TaskStatus` schemas (R1.3), statuses per project with the default set (R1.4 shape only)
- [ ] Seeded faker set, fixed seed, built once per page load
- [ ] Tasks list endpoint with assignee/status/sort/limit filters
- [ ] Replaces the T-3 placeholder

## Test plan (added by /dev:implement-ticket)

## Result
