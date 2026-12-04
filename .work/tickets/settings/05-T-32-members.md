# T-32: Members settings

**Type:** feature
**Parent:** settings
**Requirements:** R10.2
**Blocked by:** T-28
**Status:** ready
**Tracker:** https://github.com/nhhthong/playbook-chapter-1/issues/68
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/mocks/handlers/workspaces.test.ts, apps/web/src/api/members.ts, apps/web/src/app/[ws]/settings/members/page.tsx, apps/web/src/components/settings/MembersTable.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/settings.spec.ts
**Proof:** Vitest: role change keeps at least one owner; removing a member drops them from the list. Playwright: the 8 members show with roles; invite an email shows it pending; make a member Admin; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Workspace members with their roles: invite by email, change a role, remove a member.

- [ ] The last owner cannot be demoted or removed

## Test plan (added by /dev:implement-ticket)

## Result
