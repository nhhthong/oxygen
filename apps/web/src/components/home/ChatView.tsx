'use client';

import {useTranslations} from 'next-intl';
import type {ChatMessage as Message} from '@oxygen-pm/shared';
import {
  ChatComposer,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatMessageMetadata,
} from '@astryxdesign/core/Chat';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Timestamp} from '@astryxdesign/core/Timestamp';

/** Astryx `ai-chat` conversation: messages above, composer docked below. */
export function ChatView({
  messages,
  pendingText,
  draft,
  onDraftChange,
  onSubmit,
  error,
}: {
  messages: Message[];
  /** A message on its way to the server, shown until the reply arrives. */
  pendingText: string | null;
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmit: (text: string) => void;
  error: boolean;
}) {
  const t = useTranslations('Chat');
  const tHome = useTranslations('Home');
  return (
    <ChatLayout
      density="spacious"
      style={{height: '100%'}}
      composer={
        <ChatComposer
          value={draft}
          onChange={onDraftChange}
          onSubmit={onSubmit}
          placeholder={tHome('placeholder')}
          isDisabled={pendingText !== null}
          status={error ? {type: 'error', message: t('sendFailed')} : undefined}
        />
      }>
      <ChatMessageList isStreaming={pendingText !== null}>
        {messages.map((message) =>
          message.role === 'user' ? (
            <ChatMessage key={message.id} sender="user">
              <ChatMessageBubble
                metadata={<ChatMessageMetadata timestamp={<Timestamp value={message.createdAt} format="time" />} />}>
                {message.text}
              </ChatMessageBubble>
            </ChatMessage>
          ) : (
            <ChatMessage
              key={message.id}
              sender="assistant"
              name={t('assistantName')}
              avatar={<Avatar name={t('assistantName')} size="md" tooltip={false} />}>
              <ChatMessageBubble
                variant="ghost"
                metadata={<ChatMessageMetadata footer={<Badge variant="info" label={t('preview')} />} />}>
                {message.text}
              </ChatMessageBubble>
            </ChatMessage>
          ),
        )}
        {pendingText !== null && (
          <ChatMessage sender="user">
            <ChatMessageBubble metadata={<ChatMessageMetadata status="sending" />}>{pendingText}</ChatMessageBubble>
          </ChatMessage>
        )}
      </ChatMessageList>
    </ChatLayout>
  );
}
