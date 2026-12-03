# T-6: Onboarding step 1 creates the workspace

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3
**Blocked by:** T-5
**Status:** in-review
**Tracker:** #9
**New infrastructure:** none
**Files:** packages/shared/src/workspace.ts, packages/shared/src/workspace.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/app/onboarding/page.tsx, apps/web/src/app/onboarding/WorkspaceStep.tsx, apps/web/src/api/workspaces.ts, apps/web/src/api/auth.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/e2e/helpers.ts, apps/web/e2e/signup.spec.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/onboarding.spec.ts, apps/web/e2e/smoke.spec.ts
**Proof:** Playwright after signup: "Moon Labs" fills slug "moon-labs"; taken slug → 409 → inline error; reserved slug → no request; submit → 201 → step 2 → Skip → `/moon-labs/home` with "Getting started"; cold `/onboarding` shows a sign-in prompt; zero console errors. Vitest: `slugify("Công ty Mặt Trời")` = "cong-ty-mat-troi".
**Step:** deliver
**Base:** 937380b
**Baseline:** green

**What to build:** After signing up, the user names a workspace, gets a slug, and lands on its home with a sample project. Step 2 offers Skip only in this ticket.

- [x] Two-step layout from Astryx `form-wizard` (Stepper)
- [x] Created workspace gets the sample project; the user becomes Owner
- [x] Vietnamese names slugify without diacritics

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Vitest: `slugify` ("Công ty Mặt Trời" → "cong-ty-mat-troi", source: ticket), 32-char cap; `CreateWorkspaceRequest` rejects reserved slugs.
- Playwright `e2e/onboarding.spec.ts`: taken slug → 409 inline; reserved → no request; "Moon Labs" → `moon-labs` → 201 → step 2 → Skip → `/moon-labs/home` with "Getting started"; cold `/onboarding` → sign-in prompt.

## Result

Goal: after sign-up the user names a workspace and lands on its home with a sample project.
Changed: shared `slugify`, `CreateWorkspaceRequest`; mock `GET /api/auth/session` and `POST /api/workspaces` (201 + owner membership + sample project, 409 `slug_taken`, 401); `/onboarding` with an Astryx `Stepper` (step 2 offers Skip only); e2e helper `signUpToOnboarding`.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; shared Vitest 46, Playwright 23 passed. Verdict: VERIFIED.
Decisions:
- ASK: how does a cold `/onboarding` know there is no session? -> `GET /api/auth/session` (401 → sign-in prompt).
- Slug follows the name until the user edits it.
- Removed T-5's `/onboarding` 404 allowance.
Applied: test-plan (tier light), self-review of the diff.
skip: review-code: tier light.
