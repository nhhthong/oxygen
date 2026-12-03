# T-1: Monorepo scaffold with the Astryx landing hero, next-intl and CI smoke check

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R0.1, R0.2, R0.3, R0.4, R0.6, R4.1, R11.2
**Blocked by:** None (can start immediately)
**Status:** ready
**Tracker:** #4
**New infrastructure:** pnpm workspace, Next.js + Astryx (pinned), next-intl, ESLint, Playwright, GitHub Actions
**Files:** package.json, pnpm-workspace.yaml, .npmrc, .gitignore, LICENSE, tsconfig.base.json, eslint.config.mjs, apps/web/package.json, apps/web/next.config.ts, apps/web/tsconfig.json, apps/web/src/app/layout.tsx, apps/web/src/app/providers.tsx, apps/web/src/app/globals.css, apps/web/src/app/page.tsx, apps/web/src/i18n/request.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/playwright.config.ts, apps/web/e2e/smoke.spec.ts, .github/workflows/ci.yml
**Proof:** `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web e2e` exit 0 against `next build && next start`; smoke shows the hero h1 and GitHub CTA in en and vi (`<html lang="vi">`), different backgrounds for light and dark color schemes, zero console errors; CI green.
**Step:**
**Base:**
**Baseline:**

**What to build:** A visitor opens `/` and sees the Oxygen hero ("Open-source project management, built for humans and AI agents") with a GitHub link, in English or Vietnamese by browser language, light or dark by system setting. The repo builds, lints, type-checks and runs this smoke check in CI.

- [ ] pnpm monorepo with `apps/web` (`@oxygen-pm/web`); `apps/*` and `packages/*` globs; MIT LICENSE
- [ ] `@astryxdesign/core` and `@astryxdesign/theme-neutral` pinned exactly (no `^`/`~`); hero copied with the pinned Astryx CLI `template centered-hero`, icon imports resolved
- [ ] next-intl without locale URL prefix (cookie `NEXT_LOCALE`, then `Accept-Language`, then English); no hard-coded strings
- [ ] Theme follows system light/dark
- [ ] CI runs lint, typecheck and Playwright smoke

## Test plan (added by /dev:implement-ticket)

## Result
