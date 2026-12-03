# T-8: Landing sections and language switch

**Type:** feature
**Parent:** public-and-auth
**Requirements:** R4.1, R0.2
**Blocked by:** T-1
**Status:** ready
**Tracker:** #11
**New infrastructure:** none
**Files:** apps/web/src/app/page.tsx, apps/web/src/components/landing/Features.tsx, apps/web/src/components/landing/SelfHost.tsx, apps/web/src/components/landing/Footer.tsx, apps/web/src/components/LocaleSwitcher.tsx, apps/web/src/i18n/set-locale.ts, apps/web/public/landing/screenshot.png, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/landing.spec.ts
**Proof:** Playwright: `/` shows features Kanban, Tasks, MCP, AI Chat; screenshot loads with translated alt; self-host section contains `docker compose up -d`; footer shows MIT and GitHub; nothing matches /pricing/i; choosing "Tiếng Việt" sets `NEXT_LOCALE=vi` and re-renders in Vietnamese; screenshots at 375 px and 1280 px, light and dark; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** The landing page is complete: product screenshot, feature sections, self-host with Docker, footer with GitHub link and a language switch.

- [ ] Built from Astryx `Section`, `Grid`, `Card`
- [ ] Screenshot is a committed static image until real screens exist
- [ ] No pricing page or link

## Test plan (added by /dev:implement-ticket)

## Result
