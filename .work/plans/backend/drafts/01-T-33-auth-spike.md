# T-33: Prototype NestJS, Prisma, and Better Auth integration

**Type:** spike
**Parent:** backend
**Requirements:** R0.7
**Blocked by:** None (can start immediately)
**Status:** ready
**New infrastructure:** NestJS, PostgreSQL, Prisma, Better Auth
**Files:** apps/api/package.json, apps/api/tsconfig.json, apps/api/src/main.ts, apps/api/src/app.module.ts, apps/api/src/prisma/prisma.service.ts, apps/api/src/auth/auth.ts, apps/api/prisma/schema.prisma, apps/api/test/auth-spike.spec.ts
**Proof:** `pnpm --filter @oxygen-pm/api test` passes signup -> login -> `GET /api/auth/session` returning 200 `Session` with `Set-Cookie` against PostgreSQL
**Step:**
**Base:**
**Baseline:**

**What to build:** A minimal runnable NestJS service (`apps/api`) connected to PostgreSQL via Prisma and Better Auth, proving that Better Auth mounts cleanly in NestJS, persists users/sessions in Postgres, and returns a valid `Session` cookie on `GET /api/auth/session` and `GET /api/health`.

- [ ] `apps/api` workspace package (`@oxygen-pm/api`) builds, lints, and typechecks in the pnpm monorepo
- [ ] Prisma connects to PostgreSQL and applies the initial Better Auth schema (`User`, `Session`, `Account`, `Verification`)
- [ ] `GET /api/health` returns 200 and Better Auth handles signup, login, and `GET /api/auth/session` with `Set-Cookie`
- [ ] Integration test proves the auth round-trip against PostgreSQL and documents any NestJS/Better Auth adapter findings in `.work/notes.md`

## Test plan (added by /dev:implement-ticket)

## Result
