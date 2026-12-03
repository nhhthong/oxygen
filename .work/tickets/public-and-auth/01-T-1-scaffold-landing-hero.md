# T-1: Monorepo scaffold with the Astryx landing hero, next-intl and CI smoke check

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R0.1, R0.2, R0.3, R0.4, R0.6, R4.1, R11.2
**Blocked by:** None (can start immediately)
**Status:** in-review
**Tracker:** #4
**New infrastructure:** pnpm workspace, Next.js + Astryx (pinned), next-intl, ESLint, Playwright, GitHub Actions
**Files:** package.json, pnpm-workspace.yaml, .npmrc, .gitignore, LICENSE, tsconfig.base.json, apps/web/eslint.config.mjs, apps/web/AGENTS.md, apps/web/package.json, apps/web/next.config.ts, apps/web/tsconfig.json, apps/web/src/app/layout.tsx, apps/web/src/app/providers.tsx, apps/web/src/app/globals.css, apps/web/src/app/page.tsx, apps/web/src/i18n/request.ts, apps/web/src/i18n/config.ts, apps/web/src/lib/links.ts, apps/web/e2e/fixtures.ts, CLAUDE.md, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/playwright.config.ts, apps/web/e2e/smoke.spec.ts, .github/workflows/ci.yml
**Proof:** `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web e2e` exit 0 against `next build && next start`; smoke shows the hero h1 and GitHub CTA in en and vi (`<html lang="vi">`), different backgrounds for light and dark color schemes, zero console errors; CI green.
**Step:** deliver
**Base:** 7412647
**Baseline:** none: no code at Base

**What to build:** A visitor opens `/` and sees the Oxygen hero ("Open-source project management, built for humans and AI agents") with a GitHub link, in English or Vietnamese by browser language, light or dark by system setting. The repo builds, lints, type-checks and runs this smoke check in CI.

- [x] pnpm monorepo with `apps/web` (`@oxygen-pm/web`); `apps/*` and `packages/*` globs; MIT LICENSE
- [x] `@astryxdesign/core` and `@astryxdesign/theme-neutral` pinned exactly (no `^`/`~`); hero copied with the pinned Astryx CLI `template centered-hero`, icon imports resolved
- [x] next-intl without locale URL prefix (cookie `NEXT_LOCALE`, then `Accept-Language`, then English); no hard-coded strings
- [x] Theme follows system light/dark
- [x] CI runs lint, typecheck and Playwright smoke

## Test plan (added by /dev:implement-ticket)

Tier: light (scaffold; mistakes show on first look and revert cleanly).
Proof: `pnpm lint && pnpm typecheck && pnpm --filter @oxygen-pm/web e2e` (Playwright against `next build && next start`).
- smoke.spec `/` en: h1 = "Open-source project management, built for humans and AI agents" (source: DECISIONS.md landing); GitHub CTA href = https://github.com/nhhthong/playbook-chapter-1; `html[lang=en]`; zero console errors/pageerrors.
- smoke.spec `/` with locale vi-VN: `html[lang=vi]`, h1 is the vi message.
- smoke.spec colorScheme dark vs light: computed body background differs.
- Pins: `grep` shows no `^`/`~` for @astryxdesign/*; LICENSE first line "MIT License".
- CI: workflow runs the same three commands.

## Result

Goal: a visitor sees the Oxygen hero in en/vi, light/dark; repo builds, lints, type-checks and smoke-tests in CI.
Changed: pnpm monorepo (`apps/web` = `@oxygen-pm/web`), Next 16.5.0 + React 19.3.1, Astryx 0.7.17 pinned, hero from `astryx template centered-hero`, next-intl without URL prefix (cookie, Accept-Language, en), Playwright smoke with a console-error fixture, GitHub Actions CI, MIT LICENSE.
Proof: `pnpm lint && pnpm typecheck && pnpm e2e` → lint 0 errors (1 warning: `<img>` for the placeholder screenshot), tsc clean, Playwright `3 passed` (hero en, hero vi with `lang=vi`, heading color black/white for light/dark). Verdict: VERIFIED locally; CI result on the PR.
Decisions:
- ASK: how to prove light/dark? -> compare heading color, not body background: Astryx sets `color-scheme: light dark` and leaves body transparent, so the canvas follows the system (screenshot checked).
- ASK: template icons? -> the pinned CLI rewrites `@astryxdesign/template-icons` to `@heroicons/react` (2.2.0, pinned).
- ASK: TypeScript version? -> 6.0.3: `eslint-config-next` 16.5.0 peers `typescript <6.1.0`; 7.x rejected.
- ASK: Playwright version? -> 1.63.0, matching the preinstalled browser; CI installs Chromium itself.
- `astryx init` wrote `apps/web/AGENTS.md` (kept, linked from CLAUDE.md) and `GEMINI.md` (removed).
Applied: test-plan (tier light), self-review of the diff.
skip: review-code: tier light.
