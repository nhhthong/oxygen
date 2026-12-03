# Brief: epic public-and-auth

## Goal
A visitor lands on Oxygen's public landing page, signs up or logs in (UI only, MSW-mocked API), completes onboarding (create workspace, invite members), and arrives at `/[ws]/home`.
This epic is the first in an empty repo: the first ticket also carries the monorepo scaffold, toolchain, CI and one smoke check.

## Requirements (source: docs/DECISIONS.md; index: .work/spec-index.md; all ✅)
- R0.1 Name Oxygen, MIT, npm scope `@oxygen-pm/*`.
- R0.2 UI English default + Vietnamese via `next-intl`; no hard-coded user-visible strings.
- R0.3 pnpm monorepo at repo root: `apps/web`, `apps/api`, `packages/shared`. (`apps/api` NestJS is backend phase; not needed now.)
- R0.4 Next.js App Router + Astryx (pinned exact version), `@astryxdesign/theme-neutral`, light/dark follows system.
- R0.5 Contract: zod schemas in `packages/shared`; typed fetch client + TanStack Query in web; MSW handlers built on the same schemas.
- R0.6 CI on GitHub Actions: lint, typecheck, Vitest, Playwright smoke (each page loads, no console errors). No coverage target.
- R4.1 Landing `/`: hero ("Open-source project management, built for humans and AI agents"), product screenshot, features (Kanban, Tasks, MCP, AI Chat), self-host with Docker section, GitHub CTA, footer. No pricing page.
- R5.1 `/login`, `/signup` with Astryx `login-split` template: email/password + GitHub and Google buttons (OAuth buttons are UI only).
- R5.2 `/forgot-password` UI.
- R5.3 Sign-up flow: signup → verify-email screen → `/onboarding` 2 steps (1: workspace name + slug; 2: invite members by email, skippable) → `/[ws]/home` with a sample project. (Home page content itself is a later epic; here it may be a placeholder that proves arrival.)
- R11.2 Phase 1 is built in small steps, one verifiable commit each.

## Binding decisions and notes
- CLAUDE.md: reuse Astryx components/templates before custom; zod in `packages/shared` single source; i18n for all strings; prove each step runs (typecheck, lint, tests, Playwright with no console errors); one verifiable step per commit; pin versions.
- Delivery: PR into `main`, PR size cap ~400 changed lines excluding lockfiles/generated files (docs/agents/workflow.md).
- Domain: User → Workspace (slug in URL `[ws]`) → Project → Task. Workspace roles Owner/Admin/Member/Guest.
- .work/notes.md: D-1 only (settings scope; not this epic).

## Code map
- Repo has no application code. Present: `CLAUDE.md`, `docs/`, `.work/`, `.claude/skills/`.
- Toolchain available: Node v22.23.5, pnpm 10.28.0.
- Astryx reference clone (read-only) at `/home/user/meta/astryx`:
  - `apps/example-nextjs` (Next ^16.4.5, React ^19.3.1, TypeScript ^6; `src/app/{layout,page,providers}.tsx`, `globals.css`).
  - Page templates in `packages/cli/assets/templates/pages/`: `login`, `login-card`, `login-split`, `login-sso`, `centered-hero`, `gallery-hero`, `form-wizard`, `form-wizard-inline`, `form-wizard-vertical`, `shell-side-nav`, `ai-chat-landing`, ...
  - Astryx CLI `@astryxdesign/cli` has docs, templates and scaffolding commands; `init` writes an Astryx guide to AGENTS.md/CLAUDE.md.
  - Astryx is beta; React 19 required; components imported from `@astryxdesign/core`, CSS pre-built.

## Constraints
- Vertical slices: each ticket cuts a complete path (shared schema → MSW handler → UI → test), is demoable alone, fits one session, stays under the PR cap.
- No ticket whose only job is tests or an ADR. Fold small chores of one kind into one ticket.
- Infrastructure arrives with the first ticket that needs it; no infra-only ticket.
- Spec Infrastructure table (relevant rows): pnpm + Next + Astryx (not set up), next-intl (not set up), GitHub Actions + Playwright (not set up), zod + TanStack Query + MSW + seeded faker (not set up).
