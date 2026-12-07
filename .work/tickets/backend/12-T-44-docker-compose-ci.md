# T-44: Docker Compose deployment and full-stack CI cutover

**Type:** task
**Parent:** backend
**Requirements:** R0.10
**Blocked by:** T-38, T-39, T-40, T-43
**Status:** done
**New infrastructure:** docker-compose
**Files:** .dockerignore, docker-compose.yml, .env.example, apps/api/Dockerfile, apps/web/Dockerfile, .github/workflows/ci.yml
**Proof:** `docker compose up -d --build` starts healthy `web`, `api`, `postgres`, and `s3` services and `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` passes in CI
**Step:**
**Base:**
**Baseline:**

**What to build:** Self-hosted `docker-compose.yml` running `web`, `api`, `postgres`, and `s3` (SeaweedFS) with healthchecks and `.env.example`, plus CI updates so full-stack build, API tests, and Playwright smoke tests pass together within the 10-minute CI budget (`D-8`).

- [x] `docker-compose.yml` and Dockerfiles for `apps/web` and `apps/api` build and start `web`, `api`, `postgres`, and `s3` cleanly
- [x] `.env.example` documents all required environment variables (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `LLM_ENCRYPTION_KEY`, S3 config)
- [x] `docker compose up -d --build` reaches healthy state and serves `apps/web` backed by `apps/api`
- [x] `.github/workflows/ci.yml` runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm e2e` green within the 10-minute timeout

## Test plan (added by /dev:implement-ticket)
- `docker compose -p oxygen-smoke up -d --build --wait`: verified all 4 services (`postgres`, `s3`, `api`, `web`) reach `healthy`, `GET /api/health` on API (`{"ok":true}`) and via Web Next.js rewrite (`{"ok":true}`), and `GET /` on Web (`200`).
- `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`.

## Result
- Added `.dockerignore`, `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.yml`, and `.env.example`.
- Proof: `pnpm lint`, `pnpm typecheck`, `pnpm --filter @oxygen-pm/api test` (16/16), `pnpm --filter @oxygen-pm/web test` (65/65), `playwright test` (72/72) all pass. Verdict: VERIFIED.
