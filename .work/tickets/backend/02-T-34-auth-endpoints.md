# T-34: Auth endpoints and web real-API proxy toggle

**Tracker:** https://github.com/nhhthong/oxygen/issues/84
**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-33 (#83)
**Status:** in-review
**New infrastructure:** none
**Files:** apps/api/package.json, apps/api/src/auth/auth.module.ts, apps/api/src/auth/auth.service.ts, apps/api/src/auth/auth.controller.ts, apps/api/src/auth/auth.guard.ts, apps/api/src/auth/auth.ts, apps/api/src/app.module.ts, apps/api/src/app.setup.ts, apps/api/src/common/zod-validation.pipe.ts, apps/api/test/auth.spec.ts, apps/web/next.config.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` verifies all `/api/auth/*` endpoints against `packages/shared` schemas, and `apps/web` proxies `/api/*` to `apps/api` when `NEXT_PUBLIC_API_MOCKING=disabled` while Phase 1 MSW CI remains green
**Step:** deliver
**Base:** 8975784
**Baseline:** green

**What to build:** Complete the `/api/auth/*` contract (`session`, `me`, `signup`, `resend-verification`, `login`, `logout`, `forgot-password`) backed by Better Auth + Prisma, and add a real-API proxy/mode toggle in `apps/web` so web auth flows talk to `apps/api` without breaking Phase 1 MSW tests.

- [x] All `/api/auth/*` routes validate requests and serialize responses using `packages/shared` zod schemas
- [x] `AuthGuard` protects authenticated routes (`PATCH /api/auth/me`) and returns `401` when unauthenticated
- [x] `apps/web` routes `/api/*` to `apps/api` when real-API mode is enabled (via `next.config.ts` rewrite and mock worker toggle), leaving default MSW mode green
- [x] Integration tests cover signup, login, session, profile update, logout, forgot-password, and resend-verification

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: `/api/auth/session`, `/api/auth/me`, `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/resend-verification`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `8975784`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Unauthenticated `session` & `me` | integration | `auth.spec.ts` -> 401 `{code: 'unauthenticated'}` | `apps/web/src/mocks/handlers/auth.ts` |
| Signup, duplicate 409, login, `PATCH /me`, logout | integration | `auth.spec.ts` -> `Session.parse` passes | `packages/shared/src/session.ts` |
| Forgot-password, resend-verification, null-byte & bad JSON | integration | `auth.spec.ts` -> 202 / 400 `{code: 'invalid_request'}` | `packages/shared/src/auth.ts` |

## Result

- **Goal & change:** Implemented `/api/auth/*` (`session`, `me`, `signup`, `login`, `logout`, `forgot-password`, `resend-verification`) in `AuthController` backed by Better Auth + Prisma, `ZodValidationPipe`, `AuthGuard`, optional GitHub/Google OAuth via env vars, and `/api/*` rewrite in `apps/web/next.config.ts`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 2 passed (2), Tests 5 passed (5)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed Adversary findings: rejected `\u0000` null bytes in `ZodValidationPipe` and malformed JSON in `app.setup.ts` with `400 {code: 'invalid_request'}`, fixed signup non-422 status (`BadRequestException`), and added `/api/auth/error` to `BETTER_AUTH_PREFIXES`.
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
