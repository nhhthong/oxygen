# T-2: Forgot-password page on the first API contract

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.2, R0.5, R0.3, R0.6, R0.2
**Blocked by:** T-1
**Status:** ready
**Tracker:** #5
**New infrastructure:** packages/shared (zod), typed fetch client, TanStack Query, MSW browser worker, Vitest
**Files:** packages/shared/package.json, packages/shared/tsconfig.json, packages/shared/src/index.ts, packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/api/client.ts, apps/web/src/api/client.test.ts, apps/web/src/app/query-provider.tsx, apps/web/src/mocks/browser.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/MockProvider.tsx, apps/web/public/mockServiceWorker.js, apps/web/src/app/forgot-password/page.tsx, apps/web/src/i18n/messages.test.ts, apps/web/vitest.config.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/smoke.spec.ts, .github/workflows/ci.yml
**Proof:** `pnpm test` passes (schema rejects bad email; client parses a 202 via `msw/node` and throws on a bad shape; en/vi key sets equal). Playwright: `/forgot-password` with an invalid email shows a translated error and sends no request; a valid email sends `POST /api/auth/forgot-password` → 202 from MSW and shows "Check your email"; zero console errors in dev and production build.
**Step:**
**Base:**
**Baseline:**

**What to build:** A user who forgot their password enters an email on `/forgot-password` and sees a confirmation. The request goes through the shared zod contract, the typed client and TanStack Query, answered by MSW.

- [ ] zod schemas in `packages/shared` validate both request and response
- [ ] MSW starts before the app renders, in dev and production builds, quiet in the console
- [ ] Inline validation, confirmation state, "Back to log in" link to `/login`
- [ ] Vitest runs in CI

## Test plan (added by /dev:implement-ticket)

## Result
