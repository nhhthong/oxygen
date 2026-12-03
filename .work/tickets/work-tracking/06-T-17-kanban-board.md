# T-17: Kanban board view

**Type:** feature
**Parent:** work-tracking
**Requirements:** R9.5
**Blocked by:** T-16
**Status:** ready
**Tracker:** #36
**New infrastructure:** none
**Files:** apps/web/src/app/[ws]/projects/[key]/page.tsx, apps/web/src/components/projects/KanbanBoard.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/project.spec.ts
**Proof:** Playwright: `/acme/projects/OXY?view=board` shows one column per project status with counts; dragging a card Todo → Done moves it on the page; a card opens the drawer; reload restores the seed; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** The project Board view (`kanban-board`) lets users drag cards between status columns; nothing is saved.

- [ ] Local state only, no API call

## Test plan (added by /dev:implement-ticket)

## Result
