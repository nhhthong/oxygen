# T-44: Docker Compose deployment and full-stack CI cutover

**Type:** task
**Parent:** backend
**Requirements:** R0.10
**Blocked by:** T-38, T-39, T-40, T-43
**Status:** ready
**New infrastructure:** docker-compose
**Files:** docker-compose.yml, .env.example, apps/api/Dockerfile, apps/web/Dockerfile, .github/workflows/ci.yml
**Proof:** `docker compose up -d --build` starts healthy `web`, `api`, `postgres`, and `minio` services and `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` passes in CI
**Step:**
**Base:**
**Baseline:**

**What to build:** Self-hosted `docker-compose.yml` running `web`, `api`, `postgres`, and `minio` with healthchecks and `.env.example`, plus CI updates so full-stack build, API tests, and Playwright smoke tests pass together within the 10-minute CI budget (`D-8`).

- [ ] `docker-compose.yml` and Dockerfiles for `apps/web` and `apps/api` build and start `web`, `api`, `postgres`, and `minio` cleanly
- [ ] `.env.example` documents all required environment variables (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `LLM_ENCRYPTION_KEY`, S3/MinIO config)
- [ ] `docker compose up -d --build` reaches healthy state and serves `apps/web` backed by `apps/api`
- [ ] `.github/workflows/ci.yml` runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm e2e` green within the 10-minute timeout

## Test plan (added by /dev:implement-ticket)

## Result
