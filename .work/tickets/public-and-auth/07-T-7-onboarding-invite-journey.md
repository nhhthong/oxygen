# T-7: Onboarding step 2 invites members, plus the end-to-end visitor journey

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3, R4.1, R11.2
**Blocked by:** T-6
**Status:** ready
**Tracker:** #10
**New infrastructure:** none
**Files:** packages/shared/src/invite.ts, packages/shared/src/invite.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/app/onboarding/InviteStep.tsx, apps/web/src/app/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/journey.spec.ts
**Proof:** Playwright journey in en-US and vi-VN: `/` → "Get started" → signup → verify → onboarding step 1 → step 2 with two emails → `POST /api/workspaces/moon-labs/invites` → 201 → toast → `/moon-labs/home`; an invalid email shows an inline error and sends no request; zero console errors; CI green. Vitest: invite schema rejects an empty list and duplicates.
**Step:**
**Base:**
**Baseline:**

**What to build:** The new owner invites teammates by email (or skips) and lands on the workspace home. A visitor can go from the landing hero to their own workspace in one flow.

- [ ] Invite list parsed from comma or newline separated emails, capped per request
- [ ] Landing hero gets a "Get started" button to `/signup`
- [ ] Journey uses client-side navigation only

## Test plan (added by /dev:implement-ticket)

## Result
