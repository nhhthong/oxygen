# T-11: Chat conversation with history sidebar and mocked replies

**Type:** feature
**Parent:** app-shell-home
**Requirements:** R6.2
**Blocked by:** T-10
**Status:** done
**Tracker:** #24
**New infrastructure:** none
**Files:** packages/shared/src/chat.ts, packages/shared/src/chat.test.ts, packages/shared/src/index.ts, apps/web/src/mocks/db.ts, apps/web/src/mocks/handlers/chat.ts, apps/web/src/mocks/handlers/index.ts, apps/web/src/mocks/assistant.ts, apps/web/src/mocks/assistant.test.ts, apps/web/src/api/chat.ts, apps/web/src/app/[ws]/home/page.tsx, apps/web/src/components/home/ChatView.tsx, apps/web/src/components/home/ConversationList.tsx, apps/web/messages/en.json, apps/web/messages/vi.json, apps/web/e2e/chat.spec.ts
**Proof:** Vitest: the mock assistant answers "my tasks" with the user's open task count from the seed, and an unknown prompt with the fallback text. Playwright: sending a message from Home switches to the `ai-chat` layout, shows the user message and a mocked reply, adds the conversation to the history sidebar; a second conversation appears above the first; selecting the first restores its messages; a suggested prompt starts a conversation; zero console errors.
**Step:** deliver
**Base:** ea06ada
**Baseline:** green

**What to build:** After the first message, Home becomes a chat with a conversation-history sidebar. Replies are mocked from the workspace data until the real assistant arrives.

- [x] Shared `Conversation`, `ChatMessage`, `SendMessageRequest` schemas
- [x] Mock endpoints: list conversations, create conversation, send message (returns the assistant reply)
- [x] Layout from the Astryx `ai-chat` template and `Chat` component
- [x] Minimal centered conversation layout (`ChatView`: no preview badge or timestamp clutter)

## Test plan (added by /dev:implement-ticket)
Tier: light. Vitest: `chat.test.ts` (request trim/limits, title rule), `assistant.test.ts` (my tasks count from seed, overdue, projects, fallback). Playwright: `chat.spec.ts` (first message → `?c=` conversation with reply, history entry; second conversation above first via New chat + suggested prompt; selecting restores; follow-up stays in the same conversation); full suite.

## Result
Goal: after the first message Home becomes a minimal chat (Gemini / ChatGPT / Claude style) with a history sidebar.
- Shared `ChatMessage`, `Conversation`, `ConversationList`, `ConversationDetail`, `SendMessageRequest`, `conversationTitle`.
- Mock endpoints under `/api/workspaces/:slug/conversations` (list, create with first message, get, send); `assistantReply` answers from workspace data.
- Home: `?c=<id>` opens `ChatView` (centered `ChatLayout`, `ChatMessageList`, clean prose replies); `ConversationList` shows once a conversation exists; "New chat" returns to the landing.
- Proof: `pnpm lint` 0 problems; `pnpm typecheck` ok; `pnpm test` 80 passed (shared 67, web 13); `pnpm exec playwright test` 40 passed. VERIFIED.
- ASK: "a suggested prompt starts a conversation" -> the prompt fills the box (T-10) and Enter sends it; no auto-send, so "Create a task: " can be completed first.
- Mock replies are English only; real replies come from the backend assistant.
- Conversations live in page memory like other mock data; a reload loses them.
Applied: test-plan (light), self-review. skip: review-code: tier light.
