# T-55: Preselect the viewed project in "New task"

**Type:** bug
**Parent:** task-crud
**Requirements:** R13.1
**Blocked by:** None (can start immediately)
**Status:** ready
**Tracker:** https://github.com/nhhthong/oxygen/issues/135
**New infrastructure:** none
**Files:** apps/web/src/components/shell/QuickCreateTask.tsx, apps/web/e2e/shell.spec.ts
**Proof:** `pnpm e2e`: on a project that is not the first open one, "New task" shows that project and the created key has its prefix
**Step:**
**Base:**
**Baseline:**

**What to build:** "New task" opened from a project page creates the task in that project instead of the first open project.

- [ ] On an open project page, that project is preselected
- [ ] Elsewhere, and on a completed or archived project, the first open project stays preselected

## Test plan (added by /dev:implement-ticket)

## Result
