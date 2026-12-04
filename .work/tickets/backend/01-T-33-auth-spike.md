# T-33: Prototype NestJS, Prisma, and Better Auth integration

**Tracker:** https://github.com/nhhthong/oxygen/issues/83
**Type:** spike
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** None (can start immediately)
**Status:** in-review
**New infrastructure:** NestJS, PostgreSQL, Prisma, Better Auth
**Files:** apps/api/package.json, apps/api/tsconfig.json, apps/api/tsconfig.build.json, apps/api/src/main.ts, apps/api/src/app.module.ts, apps/api/src/app.setup.ts, apps/api/src/prisma/prisma.service.ts, apps/api/src/auth/auth.ts, apps/api/src/health.controller.ts, apps/api/prisma/schema.prisma, apps/api/test/auth-spike.spec.ts, .github/workflows/ci.yml
**Proof:** `pnpm --filter @oxygen-pm/api test` passes signup -> login -> `GET /api/auth/get-session` returning 200 with `Set-Cookie` against PostgreSQL
**Step:** deliver
**Base:** d1e6e12
**Baseline:** green

**What to build:** A minimal runnable NestJS service (`apps/api`) connected to PostgreSQL via Prisma and Better Auth, proving that Better Auth mounts cleanly in NestJS, persists users/sessions in Postgres, and returns a valid `Session` cookie on `GET /api/auth/session` and `GET /api/health`.

- [x] `apps/api` workspace package (`@oxygen-pm/api`) builds, lints, and typechecks in the pnpm monorepo
- [x] Prisma connects to PostgreSQL and applies the initial Better Auth schema (`User`, `Session`, `Account`, `Verification`)
- [x] `GET /api/health` returns 200 and Better Auth handles signup, login, and `GET /api/auth/get-session` with `Set-Cookie`
- [x] Integration test proves the auth round-trip against PostgreSQL and documents any NestJS/Better Auth adapter findings in `.work/notes.md`

## Test plan (added by /dev:implement-ticket)

Tier: full
Seams: HTTP endpoints `GET /api/health`, Better Auth `POST /api/auth/sign-up/email`, `POST /api/auth/sign-in/email`, `GET /api/auth/get-session`
Baseline: `pnpm lint && pnpm typecheck && pnpm test` (green on `d1e6e12`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Health check | integration | `GET /api/health` returns 200 `{ok: true}` | T-33 criterion 3 |
| Better Auth signup -> login -> session | integration | `pnpm --filter @oxygen-pm/api test` (`auth-spike.spec.ts`) | `R0.7`, `packages/shared/src/session.ts` |
| Monorepo build/lint/typecheck | check | `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/api build` | `CLAUDE.md` |

## Result

- **Goal & change:** Created `@oxygen-pm/api` (`apps/api`) with NestJS 11, Prisma 6, and Better Auth 1.7.29 mounted via `toNodeHandler` before `express.json()`, plus Postgres service in `.github/workflows/ci.yml`.
- **Proof:** `DATABASE_URL="postgresql://oxygen:oxygen@localhost:5432/oxygen" pnpm --filter @oxygen-pm/api test` -> `Test Files 1 passed (1), Tests 2 passed (2)`. Verdict: **VERIFIED**.
- **Review:** `dev:review-code` (Standards, Spec, Impact, Adversary). Fixed async error forwarding (`.catch(next)`), production `BETTER_AUTH_SECRET` check, unused exports, and CI `apps/api` build step. Mapping `/api/auth/session` to `packages/shared` `Session` (`{ user, workspaces }`) is scoped to `T-34` (#84).
- **Applied:** `dev:test-plan`, `dev:review-code`, `dev:review-pr`
