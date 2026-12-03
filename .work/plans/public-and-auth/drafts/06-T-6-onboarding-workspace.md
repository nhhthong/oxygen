# T-6: Onboarding step 1 creates the workspace

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3
**Blocked by:** T-5
**Status:** ready
**Tracker:** #9
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/app/onboarding/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/onboarding.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright after signup: "Moon Labs" fills slug "moon-labs"; taken slug → 409 → inline error; reserved slug → no request; submit → 201 → step 2 → Skip → `/moon-labs/home` with "Getting started"; cold `/onboarding` shows a sign-in prompt; zero console errors. Vitest: `slugify("Công ty Mặt Trời")` = "cong-ty-mat-troi".
**Step:**
**Base:**
**Baseline:**

**What to build:** After signing up, the user names a workspace, gets a slug, and lands on its home with a sample project. Step 2 offers Skip only in this ticket.

- [ ] Two-step layout from Astryx `form-wizard` (Stepper)
- [ ] Created workspace gets the sample project; the user becomes Owner
- [ ] Vietnamese names slugify without diacritics

## Test plan (added by /dev:implement-ticket)

## Result
