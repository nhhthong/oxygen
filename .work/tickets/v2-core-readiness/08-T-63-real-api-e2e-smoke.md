# T-63: Real-API Playwright E2E smoke suite against live NestJS and PostgreSQL

**Type:** task
**Parent:** v2-core-readiness
**Requirements:** R14.7
**Blocked by:** T-61, T-62
**Tracker:** https://github.com/nhhthong/oxygen/issues/150
**Status:** ready
**New infrastructure:** none
**Files:** apps/web/playwright.real.config.ts, apps/web/e2e-real/smoke.spec.ts, apps/web/package.json, package.json, .github/workflows/ci.yml
**Proof:** `PW_CHROMIUM_PATH=/opt/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell pnpm --filter @oxygen-pm/web e2e:real` boots live NestJS + PostgreSQL + Next.js (`NEXT_PUBLIC_API_MOCKING=disabled`) and passes end-to-end with zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** Add a dedicated real-API Playwright E2E smoke suite (`e2e:real`) that runs the built web app against a live NestJS + PostgreSQL backend (with MSW disabled), verifying sign-up/onboarding, project CRUD & custom status editing, task CRUD & pagination, two-browser-context live realtime sync via Socket.IO without reload, and `/mcp` proxy reachability through Next.js — and wire it into CI.

- [ ] `apps/web/playwright.real.config.ts` and `e2e:real` script boot live NestJS + Next.js (`NEXT_PUBLIC_API_MOCKING=disabled`, `API_URL=http://localhost:3001`) against PostgreSQL without disturbing the fast MSW `e2e` suite
- [ ] `apps/web/e2e-real/smoke.spec.ts` exercises auth/onboarding, project edit/custom status/delete, task create/paginate/delete, two-context realtime update without reload, and `/mcp` proxy response with zero console errors
- [ ] GitHub Actions CI runs the real-API smoke suite against the PostgreSQL service container

## Test plan (added by /dev:implement-ticket)

## Result
