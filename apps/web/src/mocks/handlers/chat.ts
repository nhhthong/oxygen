import {
  Conversation,
  SendMessageRequest,
  conversationTitle,
  type ApiErrorBody,
  type ChatMessage,
  type ConversationDetail,
  type ConversationList,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {assistantReply} from '../assistant';
import {db, type MockConversation} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});
const base = '*/api/workspaces/:slug/conversations';
let nextId = 1;

/** The signed-in user and the workspace in the URL, or the error response to send. */
function scope(slug: unknown) {
  const userId = db.sessionUserId;
  if (!userId) return {failure: error('unauthenticated', 401)};
  const workspace = db.workspaces.find((w) => w.slug === slug);
  if (!workspace) return {failure: error('workspace_not_found', 404)};
  return {userId, workspace};
}

function detail(conversation: MockConversation): ConversationDetail {
  return {
    // Parsing strips the mock-only owner fields.
    conversation: Conversation.parse(conversation),
    messages: db.messages.filter((m) => m.conversationId === conversation.id),
  };
}

/** Stores the user's message and the mocked assistant reply. */
function exchange(conversation: MockConversation, userId: string, text: string) {
  const now = new Date();
  const message = (role: ChatMessage['role'], body: string, at: Date): ChatMessage => ({
    id: `msg_${nextId++}`,
    conversationId: conversation.id,
    role,
    text: body,
    createdAt: at.toISOString(),
  });
  const projects = db.projects.filter((p) => p.workspaceId === conversation.workspaceId);
  const projectIds = new Set(projects.map((p) => p.id));
  const reply = assistantReply(text, {
    userId,
    today: now.toLocaleDateString('en-CA'),
    tasks: db.tasks.filter((t) => projectIds.has(t.projectId)),
    projects,
  });
  db.messages.push(message('user', text, now), message('assistant', reply, new Date(now.getTime() + 1)));
  conversation.updatedAt = new Date(now.getTime() + 1).toISOString();
}

export const chatHandlers = [
  http.get(base, ({params}) => {
    const s = scope(params.slug);
    if (s.failure) return s.failure;
    // Newest activity first; the array order breaks ties (later-created wins).
    const conversations = db.conversations
      .filter((c) => c.workspaceId === s.workspace.id && c.userId === s.userId)
      .map((c, i) => [c, i] as const)
      .toSorted(([a, i], [b, j]) => b.updatedAt.localeCompare(a.updatedAt) || j - i)
      .map(([c]) => Conversation.parse(c));
    return HttpResponse.json({conversations} satisfies ConversationList);
  }),
  http.post(base, async ({params, request}) => {
    const s = scope(params.slug);
    if (s.failure) return s.failure;
    const parsed = SendMessageRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    const now = new Date().toISOString();
    const conversation: MockConversation = {
      id: `conv_${nextId++}`,
      title: conversationTitle(parsed.data.text),
      createdAt: now,
      updatedAt: now,
      workspaceId: s.workspace.id,
      userId: s.userId,
    };
    db.conversations.push(conversation);
    exchange(conversation, s.userId, parsed.data.text);
    return HttpResponse.json(detail(conversation), {status: 201});
  }),
  http.get(`${base}/:id`, ({params}) => {
    const s = scope(params.slug);
    if (s.failure) return s.failure;
    const conversation = db.conversations.find((c) => c.id === params.id && c.userId === s.userId);
    if (!conversation) return error('conversation_not_found', 404);
    return HttpResponse.json(detail(conversation));
  }),
  http.post(`${base}/:id/messages`, async ({params, request}) => {
    const s = scope(params.slug);
    if (s.failure) return s.failure;
    const conversation = db.conversations.find((c) => c.id === params.id && c.userId === s.userId);
    if (!conversation) return error('conversation_not_found', 404);
    const parsed = SendMessageRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    exchange(conversation, s.userId, parsed.data.text);
    return HttpResponse.json(detail(conversation));
  }),
];
