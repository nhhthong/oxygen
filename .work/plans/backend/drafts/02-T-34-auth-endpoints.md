# T-34: Auth endpoints and web real-API proxy toggle

**Type:** feature
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** T-33
**Status:** ready
**New infrastructure:** none
**Files:** apps/api/src/auth/auth.module.ts, apps/api/src/auth/auth.controller.ts, apps/api/src/auth/auth.guard.ts, apps/api/src/common/zod-validation.pipe.ts, apps/api/test/auth.spec.ts, apps/web/next.config.ts, apps/web/src/api/ready.ts, apps/web/src/mocks/MockProvider.tsx
**Proof:** `pnpm --filter @oxygen-pm/api test` verifies all `/api/auth/*` endpoints against `packages/shared` schemas, and `apps/web` login/signup/session/profile work against `apps/api` when real-API mode is enabled while Phase 1 MSW CI remains green
**Step:**
**Base:**
**Baseline:**

**What to build:** Complete the `/api/auth/*` contract (`session`, `me`, `signup`, `resend-verification`, `login`, `logout`, `forgot-password`) backed by Better Auth + Prisma, and add a real-API proxy/mode toggle in `apps/web` so web auth flows talk to `apps/api` without breaking Phase 1 MSW tests.

- [ ] All `/api/auth/*` routes validate requests and serialize responses using `packages/shared` zod schemas
- [ ] `AuthGuard` protects authenticated routes (`PATCH /api/auth/me`) and returns `401` when unauthenticated
- [ ] `apps/web` routes `/api/*` to `apps/api` when real-API mode is enabled (via `next.config.ts` rewrite and mock worker toggle), leaving default MSW mode green
- [ ] Integration tests cover signup, login, session, profile update, logout, forgot-password, and resend-verification

## Test plan (added by /dev:implement-ticket)

## Result
