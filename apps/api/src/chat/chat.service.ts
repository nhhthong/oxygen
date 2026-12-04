import {Injectable, NotFoundException} from '@nestjs/common';
import {
  conversationTitle,
  type ApiErrorBody,
  type ChatMessage,
  type ChatRole,
  type Conversation,
  type ConversationDetail,
  type ConversationList,
} from '@oxygen-pm/shared';
import {PrismaService} from '../prisma/prisma.service';
import {AssistantService} from './assistant.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assistant: AssistantService,
  ) {}

  private mapConversation(row: {id: string; title: string; createdAt: Date; updatedAt: Date}): Conversation {
    return {
      id: row.id,
      title: row.title,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapMessage(row: {
    id: string;
    conversationId: string;
    role: string;
    text: string;
    createdAt: Date;
  }): ChatMessage {
    return {
      id: row.id,
      conversationId: row.conversationId,
      role: row.role as ChatRole,
      text: row.text,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listConversations(workspaceId: string, userId: string): Promise<ConversationList> {
    const rows = await this.prisma.conversation.findMany({
      where: {workspaceId, userId},
      orderBy: {updatedAt: 'desc'},
      select: {id: true, title: true, createdAt: true, updatedAt: true},
    });
    return {conversations: rows.map((r) => this.mapConversation(r))};
  }

  async getConversation(workspaceId: string, userId: string, conversationId: string): Promise<ConversationDetail> {
    if (!conversationId || conversationId.includes('\0')) {
      throw new NotFoundException({code: 'conversation_not_found'} satisfies ApiErrorBody);
    }
    const row = await this.prisma.conversation.findFirst({
      where: {id: conversationId, workspaceId, userId},
      include: {
        messages: {orderBy: {createdAt: 'asc'}},
      },
    });
    if (!row) {
      throw new NotFoundException({code: 'conversation_not_found'} satisfies ApiErrorBody);
    }
    return {
      conversation: this.mapConversation(row),
      messages: row.messages.map((m) => this.mapMessage(m)),
    };
  }

  async createConversation(
    workspaceId: string,
    workspaceSlug: string,
    userId: string,
    text: string,
  ): Promise<ConversationDetail> {
    const replyText = await this.assistant.reply(workspaceId, workspaceSlug, userId, [{role: 'user', text}]);
    const title = conversationTitle(text);
    const now = new Date();
    const replyAt = new Date(now.getTime() + 1);

    const created = await this.prisma.$transaction(async (tx) => {
      const conv = await tx.conversation.create({
        data: {workspaceId, userId, title},
      });
      const userMsg = await tx.chatMessage.create({
        data: {conversationId: conv.id, role: 'user', text, createdAt: now},
      });
      const assistantMsg = await tx.chatMessage.create({
        data: {conversationId: conv.id, role: 'assistant', text: replyText, createdAt: replyAt},
      });
      return {conv, messages: [userMsg, assistantMsg]};
    });

    return {
      conversation: this.mapConversation(created.conv),
      messages: created.messages.map((m) => this.mapMessage(m)),
    };
  }

  async sendMessage(
    workspaceId: string,
    workspaceSlug: string,
    userId: string,
    conversationId: string,
    text: string,
  ): Promise<ConversationDetail> {
    if (!conversationId || conversationId.includes('\0')) {
      throw new NotFoundException({code: 'conversation_not_found'} satisfies ApiErrorBody);
    }
    const existing = await this.prisma.conversation.findFirst({
      where: {id: conversationId, workspaceId, userId},
      include: {
        messages: {orderBy: {createdAt: 'asc'}},
      },
    });
    if (!existing) {
      throw new NotFoundException({code: 'conversation_not_found'} satisfies ApiErrorBody);
    }

    const turns = [
      ...existing.messages.map((m) => ({role: m.role as ChatRole, text: m.text})),
      {role: 'user' as const, text},
    ];
    const replyText = await this.assistant.reply(workspaceId, workspaceSlug, userId, turns);
    const now = new Date();
    const replyAt = new Date(now.getTime() + 1);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.chatMessage.create({
        data: {conversationId: existing.id, role: 'user', text, createdAt: now},
      });
      await tx.chatMessage.create({
        data: {conversationId: existing.id, role: 'assistant', text: replyText, createdAt: replyAt},
      });
      return tx.conversation.update({
        where: {id: existing.id},
        data: {updatedAt: replyAt},
        include: {messages: {orderBy: {createdAt: 'asc'}}},
      });
    });

    return {
      conversation: this.mapConversation(updated),
      messages: updated.messages.map((m) => this.mapMessage(m)),
    };
  }
}
