# T-22: New project dialog

**Type:** feature
**Parent:** work-tracking
**Requirements:** R8.2, R1.4, R1.1
**Blocked by:** T-12
**Status:** in-review
**Tracker:** #41
**New infrastructure:** none
**Files:** packages/shared/src/project.ts, packages/shared/src/project.test.ts, apps/web/src/mocks/handlers/projects.ts, apps/web/src/api/projects.ts, apps/web/src/components/projects/NewProjectDialog.tsx, apps/web/src/components/projects/suggestKey.ts, apps/web/src/components/projects/suggestKey.test.ts, apps/web/src/mocks/handlers/projects.test.ts, apps/web/src/app/[ws]/projects/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/projects.spec.ts
**Proof:** Vitest: create request rejects a bad key; the handler answers 409 for OXY and gives a new project the default statuses and the creator as member. Playwright: create "Design" (DSN) → row in the table and in the side nav; reload drops it; zero console errors beyond the expected 409.
**Step:** deliver
**Base:** feat/40-projects-grid (T-21)
**Baseline:** green (projects.spec.ts)

**What to build:** "New project" opens a dialog that creates a project with the default statuses.

- [x] `CreateProjectRequest`; `POST /api/workspaces/:slug/projects`

## Test plan (added by /dev:implement-ticket)

Tier `light`. Vitest: `CreateProjectRequest` trims the name, defaults the description, rejects bad keys and a blank name; mock `createProject` answers 409 for OXY and creates an active project with the default statuses, the creator as lead and member and an unused colour; `suggestKey` makes only valid keys. Playwright: the dialog suggests DES for "Design"; key OXY shows the taken error (409 allowed in the console); DSN creates the project, which shows in the table and the side nav; reload drops it.

## Result

Goal: "New project" opens a dialog that creates a project with the default statuses.
- Contract: `CreateProjectRequest {name (trimmed, 1–80), key: ProjectKey, description (default '')}`; `POST /projects` answers `ProjectSummary` 201 or 409 `project_key_taken`.
- Mock: `createProject` (active, default statuses, creator as lead and project member, first unused colour).
- UI: `NewProjectDialog` (Astryx `Dialog` purpose form; key suggested from the name until edited; field errors after submit; the 409 shows on the key field); `useCreateProject` refetches the workspace's queries, so the table and side nav update.
- Proof: `pnpm test` → shared 74, web 42 passed; `pnpm exec playwright test --trace off` → `55 passed`. Verdict: VERIFIED.
- ASK: colour picker in the dialog? -> no; the mock gives the first colour no sibling uses (fewer fields, colour is cosmetic).
- ASK: diff is about 460 lines, over the ~400 cap -> kept as one PR: the contract and mock alone are not verifiable in the UI.
- Applied: test-plan (light), test-tdd, self-review of the diff.
