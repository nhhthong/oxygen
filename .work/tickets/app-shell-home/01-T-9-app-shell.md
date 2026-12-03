# T-9: Workspace app shell with side nav, ⌘K palette and session guard

**Type:** feature
**Parent:** app-shell-home
**Requirements:** R3.1, R3.2, R3.3
**Blocked by:** None (can start immediately)
**Status:** in-review
**Tracker:** #22
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/layout.tsx, apps/web/src/components/shell/AppFrame.tsx, apps/web/src/components/shell/WorkspaceSwitcher.tsx, apps/web/src/components/shell/CommandMenu.tsx, apps/web/src/components/shell/UserMenu.tsx, apps/web/src/app/[ws]/dashboard/page.tsx, apps/web/src/app/[ws]/projects/page.tsx, apps/web/src/app/[ws]/tasks/page.tsx, apps/web/src/app/[ws]/settings/page.tsx, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/auth.ts, apps/web/src/api/auth.ts, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/helpers.ts, apps/web/e2e/shell.spec.ts, apps/web/e2e/home.spec.ts
**Proof:** Playwright: signed-in `/acme/home` shows the side nav (workspace switcher, Home, Dashboard, Projects with the pinned project list, Tasks, Settings) and top bar (⌘K, avatar); each nav item routes to its page; ⌘K opens the palette and Enter on "Tasks" navigates; avatar menu "Log out" returns to `/login`; without a session `/acme/home` redirects to `/login`; the session survives a reload; zero console errors.
**Step:** deliver
**Base:** 29fcb4d
**Baseline:** green

**What to build:** Every `/[ws]/*` page sits in the Astryx `shell-side-nav` frame. Users switch workspace, move between Home, Dashboard, Projects, Tasks and Settings, jump anywhere with ⌘K, and log out from the avatar menu. Pages without a session send the user to log in.

- [x] Shell from the Astryx `shell-side-nav` template, with a top bar holding ⌘K `CommandPalette` and the avatar menu
- [x] Projects section lists the workspace's projects
- [x] Dashboard, Projects, Tasks and Settings routes exist as titled placeholders until their epics
- [x] Session guard: 401 from `/api/auth/session` redirects to `/login`; `POST /api/auth/logout` clears it
- [x] The mock session id survives a reload (sessionStorage), so deep links work in dev and tests
- [x] Quick create is not here: it lands with task creation in work-tracking

## Test plan (added by /dev:implement-ticket)
Tier: light. Proof: `pnpm exec playwright test e2e/shell.spec.ts` (nav routing, ⌘K, logout, guard, reload) plus the full e2e suite for regressions (home, login, onboarding, journey now render inside the shell).

## Result
Goal: every `/[ws]/*` page sits in the Astryx side-nav shell with ⌘K and a session guard.
- `[ws]/layout.tsx` guards on `GET /api/auth/session` (401 → `/login`) and renders `AppFrame` (AppShell + SideNav + TopNav).
- `WorkspaceSwitcher` (SideNavHeading menu), `CommandMenu` (CommandPalette + createStaticSource, `useHotkeys('mod+k')`), `UserMenu` (Avatar DropdownMenu, `POST /api/auth/logout`).
- Placeholders: dashboard, projects, projects/[key], tasks, settings.
- Mock session id kept in sessionStorage (`MOCK_SESSION_KEY`); e2e `signIn` helper sets it via `addInitScript`.
- Proof: `pnpm lint` 0 problems; `pnpm typecheck` ok; `pnpm test` 56 passed; `pnpm exec playwright test` 36 passed. VERIFIED.
- Astryx CommandPalette clears the highlight on each query: Enter selects only after ArrowDown (test does ArrowDown, Enter). N-1.
- Diff ~500 lines incl. ~55 lines of en/vi messages; over the ~400 cap only by i18n strings, kept as one PR.
Applied: test-plan (light), self-review. skip: review-code: tier light.
