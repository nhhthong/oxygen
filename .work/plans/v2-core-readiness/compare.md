# Two-way comparison: `v2-core-readiness`

## Rubric (written before drafts)
| Criterion | Forward (`F1`–`F8`) | Backward (`B1`–`B6`) |
|---|---|---|
| Coverage | 5/5 — all 5 decided reqs covered | 5/5 — all 5 decided reqs covered |
| Grounding | 4/5 — missed MCP Guest write check | 5/5 — caught MCP `WorkspaceToolsService`, `project:*` realtime events |
| Risk first | 3/5 — realtime before RBAC/MSW parity | 5/5 — RBAC parity first (`B1`), realtime after project CRUD (`B4`) |
| Slices | 5/5 — splits `R14.1` & `R14.2` to stay under ~400-line PR cap | 3/5 — `B2` & `B3` would each exceed ~400 lines |
| Reuse | 5/5 — reuses `useWorkspaceRealtime`, `TaskStatus`, `StorageService` | 5/5 — reuses `MEMBER_MANAGERS`, `workspaceAccess`, `StorageService` |
| Data & Concurrency Safety | 5/5 — `FOR UPDATE`, storage error propagation | 5/5 — `FOR UPDATE`, storage error propagation |
| **Total** | **27/30** | **28/30 (Base)** |

## Row comparison
- **Both (5/5 requirement areas matched — 100% agreement on scope):**
  - `F2` ↔ `B1` (`R14.6`): Keep as `T-56` (includes Backward's MCP & `FilesController` Guest check).
  - `F3` + `F4` ↔ `B2` (`R14.1`): Keep Forward's 2-ticket split as `T-57` (edit/archive) and `T-58` (delete + storage cleanup) to stay under ~400-line PR cap.
  - `F5` + `F6` ↔ `B3` (`R14.2`): Keep Forward's 2-ticket split as `T-59` (create/rename/recategorize/reorder) and `T-60` (delete with atomic task reassignment) to stay under ~400-line PR cap.
  - `F7` ↔ `B5` (`R14.7` indexes + pagination): Keep as `T-62` (uses `prisma db push` per `.work/spec-index.md`, no migrations folder).
  - `F8` ↔ `B6` (`R14.7` real-API E2E): Keep as `T-63` at the end so it verifies the full finished stack.
- **Order conflict (1):**
  - `F1` vs `B4` (`R14.5` realtime + `/mcp` proxy): Keep Backward's order (`T-61`, blocked by `T-58` and `T-60`) so `ProjectsService` emits `project:created`/`project:updated`/`project:deleted` in one pass instead of touching `ProjectsService` twice.
- **Backward only / Forward only:** None (0 dropped).

## Assumptions & Open Points
- Both sides agreed on Owner/Admin permission boundary for `R14.1` and `R14.2`, immutable project keys, `TaskStatus.slug` as external `id`, `409 last_status` + `replacementStatusId` on status delete, and backward-compatible `nextCursor?: string | null`. None contradict; each ticket settles implementation details in step 2 (`D-n`).
- Note: Both drafts mentioned `prisma/migrations/`; corrected to `prisma/schema.prisma` (`prisma db push`, per `.work/spec-index.md` Infrastructure table).

## Risks to watch
- `T-56`: Enforcing MSW workspace membership checks must not break existing seeded E2E tests (verify `e2e/*.spec.ts`).
- `T-58`: Project delete must delete all task attachment files via `StorageService.delete` and propagate storage errors without leaving orphaned DB rows or files.
- `T-60`: Deleting a status with tasks must lock affected `Task` rows (`FOR UPDATE`) and reject `409 last_status`.
- `T-61`: Next.js `/mcp` rewrite must cover both `/mcp` and `/mcp/:path*`.
- `T-63`: Real-API Playwright smoke must run cleanly with `PW_CHROMIUM_PATH` (`N-9`) against live NestJS + PostgreSQL.
