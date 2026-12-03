# T-7: Onboarding step 2 invites members, plus the end-to-end visitor journey

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.3, R4.1, R11.2
**Blocked by:** T-6
**Status:** in-review
**Tracker:** #10
**New infrastructure:** none
**Files:** packages/shared/src/invite.ts, packages/shared/src/invite.test.ts, apps/web/src/mocks/handlers/workspaces.ts, apps/web/src/app/onboarding/InviteStep.tsx, apps/web/src/app/onboarding/page.tsx, apps/web/src/api/workspaces.ts, apps/web/src/mocks/db.ts, apps/web/src/app/providers.tsx, packages/shared/src/index.ts, apps/web/src/app/page.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/journey.spec.ts
**Proof:** Playwright journey in en-US and vi-VN: `/` → "Get started" → signup → verify → onboarding step 1 → step 2 with two emails → `POST /api/workspaces/moon-labs/invites` → 201 → toast → `/moon-labs/home`; an invalid email shows an inline error and sends no request; zero console errors; CI green. Vitest: invite schema rejects an empty list and duplicates.
**Step:** deliver
**Base:** 9ebf966
**Baseline:** green

**What to build:** The new owner invites teammates by email (or skips) and lands on the workspace home. A visitor can go from the landing hero to their own workspace in one flow.

- [x] Invite list parsed from comma or newline separated emails, capped per request
- [x] Landing hero gets a "Get started" button to `/signup`
- [x] Journey uses client-side navigation only

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Vitest `packages/shared/src/invite.test.ts`: list parsing; request rejects empty, duplicate (case-insensitive), invalid, over 20.
- Playwright `e2e/journey.spec.ts` in en-US and vi-VN: `/` → Get started → signup → Continue → create "Moon Labs" → "bo@" inline error → two emails → request body `{emails:[2]}` → 201 → toast → `/moon-labs/home` with "Getting started"; zero console errors.

## Result

Goal: the new owner invites teammates (or skips) and the visitor journey runs end to end in both languages.
Changed: shared `parseEmailList`, `InviteMembersRequest` (1–20 unique emails), `InviteMembersResponse`; mock `POST /api/workspaces/:slug/invites`; `InviteStep` (TextArea, Skip, Send); landing hero "Get started" → `/signup` (GitHub becomes secondary); Astryx `InternationalizationProvider` follows the app locale so Astryx's own strings ("Optional" → "Tùy chọn") are translated.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; shared Vitest 52, Playwright 25 passed (journey ×2 locales); vi screenshot of step 2 checked. Verdict: VERIFIED.
Decisions:
- ASK: invite cap? -> 20 per request (`MAX_INVITES_PER_REQUEST`); invites are stored, nothing is delivered.
- ASK: Astryx built-in strings in Vietnamese? -> `InternationalizationProvider` with the shipped `vi-VN` catalog, found by `astryx search locale`.
- The sample project name "Getting started" is mock data, not a UI string, so it stays English.
Applied: test-plan (tier light), self-review of the diff, screenshot check.
skip: review-code: tier light.
