# T-32: Members settings

**Type:** feature
**Parent:** settings
**Requirements:** R10.2
**Blocked by:** T-28
**Status:** in-review
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/68
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts, apps/web/src/api/members.ts, apps/web/src/app/[ws]/settings/members/page.tsx, apps/web/src/components/settings/MembersTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts, apps/web/src/mocks/handlers/access.ts, apps/web/src/mocks/handlers/llm.ts, apps/web/src/mocks/handlers/llm.test.ts, apps/web/src/api/workspaces.ts, apps/web/src/components/settings/sections.ts, docs/DECISIONS.md
**Proof:** Vitest: role change keeps at least one owner; removing a member drops them from the list. Playwright: the 8 members show with roles; invite an email shows it pending; make a member Admin; zero console errors.
**Step:** close
**Base:** ac956ef
**Baseline:** green

**What to build:** Workspace members with their roles: invite by email, change a role, remove a member.

- [x] The last owner cannot be demoted or removed

## Test plan (added by /dev:implement-ticket)

Tier `full` (permissions): rules in the mock, the page end to end, both as manager and as member.
- `workspaces.test.ts`: admin cannot grant or touch Owner; the last Owner cannot be demoted or removed; removal drops project memberships; non-member gets 404, wrong role 403.
- `e2e`: 8 members with roles and "(you)"; invite shows pending; change a role; demoting the only owner shows the error and keeps the role; remove; a member sees no invite, no role pickers, only Leave on their own row.

## Result

Goal: manage workspace members. Added `workspaceAccess` (member check, optional roles; 404 for non-members, 403 for the wrong role), mock `GET /invites`, `PATCH` and `DELETE /members/:userId`, shared `UpdateMemberRoleRequest`, `InviteList`, `MEMBER_MANAGERS`, hooks, and `MembersTable` with an invite dialog and a pending list. Closes the gap found in the security review: `GET /members` and `POST /invites` now check membership (invites need owner or admin); the LLM key check reuses `workspaceAccess`.

Proof: `pnpm typecheck` 0, `pnpm lint` 0, `pnpm test` (shared 84, web 62 passed), `pnpm exec playwright test --trace off` 67 passed, zero console errors. Screenshot: `.work/proof/t32.png`. VERIFIED.

- D-7: members rules (docs/DECISIONS.md).
- Follow-up: the project, task, dashboard and workspace-home handlers still skip the membership check; the real API must enforce it everywhere.
- Review (full tier, by me): removal leaves a member's tasks assigned to them (kept on purpose, noted in the dialog); self-removal of the last Owner is refused; a manager cannot remove an Owner.
- Applied: test-plan (full), test-tdd, review: one pass by me.
