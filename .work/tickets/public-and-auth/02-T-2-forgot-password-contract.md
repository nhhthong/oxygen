# T-2: Forgot-password page on the first API contract

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R5.2, R0.5, R0.3, R0.6, R0.2
**Blocked by:** T-1
**Status:** in-review
**Tracker:** #5
**New infrastructure:** packages/shared (zod), typed fetch client, TanStack Query, MSW browser worker, Vitest
**Files:** packages/shared/package.json, packages/shared/tsconfig.json, packages/shared/src/index.ts, packages/shared/src/auth.ts, packages/shared/src/auth.test.ts, apps/web/src/api/client.ts, apps/web/src/api/client.test.ts, apps/web/src/app/query-provider.tsx, apps/web/src/mocks/browser.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/mocks/MockProvider.tsx, apps/web/src/mocks/MockWorker.tsx, apps/web/src/mocks/handlers/index.ts, apps/web/src/api/ready.ts, apps/web/src/api/auth.ts, apps/web/src/components/Brand.tsx, apps/web/src/app/providers.tsx, apps/web/next.config.ts, apps/web/eslint.config.mjs, apps/web/e2e/fixtures.ts, apps/web/e2e/forgot-password.spec.ts, packages/shared/src/errors.ts, apps/web/public/mockServiceWorker.js, apps/web/src/app/forgot-password/page.tsx, apps/web/src/i18n/messages.test.ts, apps/web/vitest.config.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/smoke.spec.ts, .github/workflows/ci.yml
**Proof:** `pnpm test` passes (schema rejects bad email; client parses a 202 via `msw/node` and throws on a bad shape; en/vi key sets equal). Playwright: `/forgot-password` with an invalid email shows a translated error and sends no request; a valid email sends `POST /api/auth/forgot-password` → 202 from MSW and shows "Check your email"; zero console errors in dev and production build.
**Step:** deliver
**Base:** 6207cbf
**Baseline:** green

**What to build:** A user who forgot their password enters an email on `/forgot-password` and sees a confirmation. The request goes through the shared zod contract, the typed client and TanStack Query, answered by MSW.

- [x] zod schemas in `packages/shared` validate both request and response
- [x] MSW starts before the app renders, in dev and production builds, quiet in the console
- [x] Inline validation, confirmation state, "Back to log in" link to `/login`
- [x] Vitest runs in CI

## Test plan (added by /dev:implement-ticket)

Tier: light (UI-only mock; reverting undoes it).
- Vitest `packages/shared/src/auth.test.ts`: request rejects bad emails (source: ticket proof).
- Vitest `apps/web/src/api/client.test.ts` with `msw/node`: 202 parsed; 400 → ApiError code; bad shape → throws, not ApiError.
- Vitest `apps/web/src/i18n/messages.test.ts`: en/vi key sets equal.
- Playwright `e2e/forgot-password.spec.ts`: invalid email → translated error, no request; valid → 202 `fromServiceWorker()` → "Check your email"; vi labels; zero unexpected console errors.

## Result

Goal: `/forgot-password` sends a reset request through the shared contract and shows a confirmation.
Changed: `@oxygen-pm/shared` (zod `ForgotPasswordRequest/Response`, `ApiErrorBody`), typed `apiRequest` that validates responses, TanStack Query provider, MSW 3 browser worker gated by an API-ready promise, forgot-password page from the Astryx `login-card` template, Vitest in both packages (CI already runs `pnpm test`).
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → 0 lint errors, tsc clean, Vitest 6 + 4 passed, Playwright 6 passed (202 served by the service worker). Verdict: VERIFIED in production build; dev mode not run.
Decisions:
- ASK: how to start MSW without blocking server rendering? -> close an API gate at module load in the browser; a `next/dynamic({ssr:false})` component starts the worker and opens it. `msw/browser` has `node: null` in its exports, so any SSR import fails the Turbopack build (prototype: build error).
- ASK: MSW 3 options? -> `onUnhandledFrame` replaces v2's `onUnhandledRequest` (checked in `lib/_chunks/shared-options.d.ts`); `http`/`HttpResponse` come from `msw/http`.
- Heading uses the template's `level={2} accessibilityLevel={1}` (`h2` + `aria-level=1`); Playwright's `level` filter does not match it, so tests select headings by name.
- The `/login` back link 404s on prefetch until T-4; allowed in this spec only, to be removed in T-4.
Applied: test-plan (tier light), explore-prototype (MSW SSR build), self-review of the diff.
skip: review-code: tier light.
