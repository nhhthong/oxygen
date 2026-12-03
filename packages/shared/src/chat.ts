import {z} from 'zod';

export const ChatRole = z.enum(['user', 'assistant']);
export type ChatRole = z.infer<typeof ChatRole>;

export const ChatMessage = z.object({
  id: z.string(),
  conversationId: z.string(),
  role: ChatRole,
  text: z.string(),
  createdAt: z.iso.datetime(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const Conversation = z.object({
  id: z.string(),
  title: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Conversation = z.infer<typeof Conversation>;

/** Newest first. */
export const ConversationList = z.object({conversations: z.array(Conversation)});
export type ConversationList = z.infer<typeof ConversationList>;

export const ConversationDetail = z.object({conversation: Conversation, messages: z.array(ChatMessage)});
export type ConversationDetail = z.infer<typeof ConversationDetail>;

export const SendMessageRequest = z.object({text: z.string().trim().min(1).max(4000)});
export type SendMessageRequest = z.infer<typeof SendMessageRequest>;

const TITLE_MAX = 60;

/** A new conversation is named after the first line of its first message. */
export function conversationTitle(text: string) {
  const line = text.trim().split('\n')[0]!.trim();
  return line.length > TITLE_MAX ? `${line.slice(0, TITLE_MAX - 1)}…` : line;
}
