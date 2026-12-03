# T-11: Chat conversation with history sidebar and mocked replies

**Type:** feature
**Parent:** app-shell-home
**Requirements:** R6.2
**Blocked by:** T-10
**Status:** ready
**Tracker:** #24
**New infrastructure:** none
**Files:** packages/shared/src/chat.ts, packages/shared/src/chat.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/chat.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/mocks/assistant.ts, apps/web/src/mocks/assistant.test.ts, apps/web/src/api/chat.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/src/components/home/ChatView.tsx, apps/web/src/components/home/ConversationList.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/chat.spec.ts
**Proof:** Vitest: the mock assistant answers "my tasks" with the user's open task count from the seed, and an unknown prompt with the fallback text. Playwright: sending a message from Home switches to the `ai-chat` layout, shows the user message and a mocked reply, adds the conversation to the history sidebar; a second conversation appears above the first; selecting the first restores its messages; a suggested prompt starts a conversation; zero console errors.
**Step:**
**Base:**
**Baseline:**

**What to build:** After the first message, Home becomes a chat with a conversation-history sidebar. Replies are mocked from the workspace data until the real assistant arrives.

- [ ] Shared `Conversation`, `ChatMessage`, `SendMessageRequest` schemas
- [ ] Mock endpoints: list conversations, create conversation, send message (returns the assistant reply)
- [ ] Layout from the Astryx `ai-chat` template and `Chat` component
- [ ] Reply text is clearly labelled as a preview of the assistant

## Test plan (added by /dev:implement-ticket)

## Result
