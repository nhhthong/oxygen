# T-63: Real-API Playwright E2E smoke suite against live NestJS and PostgreSQL

**Type:** task
**Parent:** v2-core-readiness
**Requirements:** R14.7
**Blocked by:** T-61, T-62
**Tracker:** https://github.com/nhhthong/oxygen/issues/150
**Status:** done
**New infrastructure:** none
**Files:** apps/web/playwright.real.config.ts, apps/web/e2e-real/smoke.spec.ts, apps/web/next.config.ts, apps/web/package.json, apps/web/tsconfig.json, package.json, .github/workflows/ci.yml
**Proof:** `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e:real` boots live NestJS + PostgreSQL + Next.js (`NEXT_PUBLIC_API_MOCKING=disabled`) and passes end-to-end with zero console errors.
**Step:** close
**Base:** 54014fc
**Baseline:** green (`pnpm lint` and `pnpm typecheck` exited 0 at `54014fc`)

**What to build:** Add a dedicated real-API Playwright E2E smoke suite (`e2e:real`) that runs the built web app against a live NestJS + PostgreSQL backend (with MSW disabled), verifying sign-up/onboarding, project CRUD & custom status editing, task CRUD & pagination, two-browser-context live realtime sync via Socket.IO without reload, and `/mcp` proxy reachability through Next.js — and wire it into CI.

- [x] `apps/web/playwright.real.config.ts` and `e2e:real` script boot live NestJS + Next.js (`NEXT_PUBLIC_API_MOCKING=disabled`, `API_URL=http://localhost:3001`) against PostgreSQL without disturbing the fast MSW `e2e` suite
- [x] `apps/web/e2e-real/smoke.spec.ts` exercises auth/onboarding, project edit/custom status/delete, task create/paginate/delete, two-context realtime update without reload, and `/mcp` proxy response with zero console errors
- [x] GitHub Actions CI runs the real-API smoke suite against the PostgreSQL service container

## Test plan (added by /dev:implement-ticket)

Tier: light
Seams:
- `apps/web/playwright.real.config.ts` (`pnpm --filter @oxygen-pm/web e2e:real`) booting live NestJS (`:3001`) + built Next.js (`:3002`, `NEXT_PUBLIC_API_MOCKING=disabled`) against PostgreSQL
- Browser UI + Next.js proxy (`/api/*`, `/socket.io/*`, `/mcp`) exercised end-to-end in `apps/web/e2e-real/smoke.spec.ts`
- `.github/workflows/ci.yml` invoking `pnpm e2e:real` against the Postgres service container

Baseline: `pnpm lint && pnpm typecheck` (green at `54014fc`)

| What | Kind | Proof | Expected value comes from |
|---|---|---|---|
| Live NestJS + Next.js boot, auth/onboarding, project CRUD & custom statuses, task CRUD & cursor pagination, two-context Socket.IO realtime sync, `/mcp` proxy with zero console errors | smoke / e2e | `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e:real` | T-63 acceptance criteria (`R14.7`) and shared Zod contracts |
| Lint & typecheck pass including new `e2e-real` files | check | `pnpm lint && pnpm typecheck` | Repo CI standards |

Not applicable:
- unit tests: ticket adds an E2E harness and CI wiring, no new production logic.

## Result

- **Goal:** Add a real-API Playwright E2E smoke suite (`e2e:real`) running built Next.js against live NestJS + PostgreSQL with MSW disabled, and wire it into CI (`R14.7`).
- **What changed:**
  - Added `apps/web/playwright.real.config.ts` booting NestJS (`:3001`, `STORAGE_DRIVER=local`, `BETTER_AUTH_URL=http://localhost:3002`) and built Next.js (`:3002`, `NEXT_PUBLIC_API_MOCKING=disabled`, `API_URL=http://localhost:3001`) without touching the fast MSW `e2e` config (`:3100`).
  - Added `apps/web/e2e-real/smoke.spec.ts` with unique per-run email/slug covering sign-up/onboarding, project create/edit/archive/unarchive/delete, custom status add/rename/delete, task create/cursor pagination/delete, two-browser-context live Socket.IO realtime sync without reload (zero console errors on both contexts), and `/mcp` proxy checks (`401` unauthenticated + `200` `tools/list` and `list_projects` with a freshly created personal API token).
  - Fixed a real proxy bug caught by the first smoke run: added `{source: '/socket.io', destination: `${apiUrl}/socket.io/`}` in `apps/web/next.config.ts` so Next.js trailing-slash normalization does not 404 bare `/socket.io?EIO=4&transport=polling` requests.
  - Added `e2e:real` scripts in `apps/web/package.json` and root `package.json`, included `e2e-real/**/*` in `apps/web/tsconfig.json`, and wired `pnpm e2e:real` into `.github/workflows/ci.yml` (bumping job timeout to 15 min).
- **Proof:**
  - `DATABASE_URL=postgresql://oxygen:oxygen@localhost:5432/oxygen PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e:real` → `1 passed (50.0s)` (`smoke.spec.ts:6:1` `16.2s`, zero console errors on both contexts).
  - `pnpm lint` → exited `0` (0 errors; 2 pre-existing warnings in `apps/web/src/mocks/handlers/tokens.ts`).
  - `pnpm typecheck` → exited `0` across `packages/shared`, `apps/api`, `apps/web`.
- **Review (`review-code`, 2 axes):**
  - **Standards:** Replaced local cast on `/projects` JSON with `ProjectList.parse(...)` from `@oxygen-pm/shared` (`CLAUDE.md` §7).
  - **Spec:** 0 critical/warning; 1 nit noted.
- **Verdict:** `VERIFIED`
- **Pre-existing failures:** none (2 pre-existing ESLint warnings in `apps/web/src/mocks/handlers/tokens.ts`).
- **Applied:** `implement-ticket`, `test-plan`, `review-code` (Standards, Spec).


