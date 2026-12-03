# T-8: Landing sections and language switch

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R4.1, R0.2
**Blocked by:** T-1
**Status:** in-review
**Tracker:** #11
**New infrastructure:** none
**Files:** apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx, apps/web/src/components/landing/Footer.tsx, apps/web/src/components/LocaleSwitcher.tsx, apps/web/src/i18n/set-locale.ts, apps/web/public/landing/screenshot.svg, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/landing.spec.ts
**Proof:** Playwright: `/` shows features Kanban, Tasks, MCP, AI Chat; screenshot loads with translated alt; self-host section contains `docker compose up -d`; footer shows MIT and GitHub; nothing matches /pricing/i; choosing "Tiếng Việt" sets `NEXT_LOCALE=vi` and re-renders in Vietnamese; screenshots at 375 px and 1280 px, light and dark; zero console errors.
**Step:** deliver
**Base:** bbb37dd
**Baseline:** green

**What to build:** The landing page is complete: product screenshot, feature sections, self-host with Docker, footer with GitHub link and a language switch.

- [x] Built from Astryx `Section`, `Grid`, `Card`
- [x] Screenshot is a committed static image until real screens exist
- [x] No pricing page or link

## Test plan (added by /dev:implement-ticket)

Tier: light.
- Playwright `e2e/landing.spec.ts`: four feature headings; screenshot loads (`naturalWidth > 0`) with translated alt; `docker compose up -d`; footer MIT + GitHub; nothing matches /pricing/i; "Tiếng Việt" sets `NEXT_LOCALE=vi`, re-renders, `/login` stays Vietnamese; 375/1280 px × light/dark with no horizontal overflow, screenshots saved and checked.

## Result

Goal: the landing page is complete, with a language switch.
Changed: `Features` (Astryx `Grid` + `Card`), `SelfHost` (`CodeBlock`), `Footer` with `LocaleSwitcher` (`SegmentedControl` + server action setting `NEXT_LOCALE`), product screenshot as a committed SVG mock-up of the app.
Proof: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` → green; Playwright 31 passed; screenshots at 375 px dark and 1280 px light checked. Verdict: VERIFIED.
Decisions:
- ASK: product screenshot? -> a static SVG mock-up of the Kanban view until real screens exist; replace when the app shell lands.
- ASK: language switch control? -> `SegmentedControl` (two locales); a server action sets the cookie and `router.refresh()` re-renders.
Follow-ups: replace `public/landing/screenshot.svg` with a real capture after the work-tracking epic.
Applied: test-plan (tier light), self-review of the diff, screenshot check.
skip: review-code: tier light.
