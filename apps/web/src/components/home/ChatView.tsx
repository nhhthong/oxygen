'use client';

import type {CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {SparklesIcon} from '@heroicons/react/24/outline';
import type {ChatMessage as Message} from '@oxygen-pm/shared';
import {
  ChatComposer,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatMessageMetadata,
} from '@astryxdesign/core/Chat';
import {Icon} from '@astryxdesign/core/Icon';

const columnStyle: CSSProperties = {
  width: '100%',
  maxWidth: 740,
  marginInline: 'auto',
};

/** Minimal AI chat conversation (Gemini / ChatGPT / Claude style): centered prose stream and docked composer. */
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
  /** Why the last message was not sent. */
  error: string | null;
}) {
  const t = useTranslations('Chat');
  const tHome = useTranslations('Home');
  return (
    <ChatLayout
      density="spacious"
      style={{height: '100%'}}
      composer={
        <div style={columnStyle}>
          <ChatComposer
            value={draft}
            onChange={onDraftChange}
            onSubmit={onSubmit}
            placeholder={tHome('placeholder')}
            isDisabled={pendingText !== null}
            status={error ? {type: 'error', message: error} : undefined}
          />
        </div>
      }>
      <div style={columnStyle}>
        <ChatMessageList isStreaming={pendingText !== null}>
          {messages.map((message) =>
            message.role === 'user' ? (
              <ChatMessage key={message.id} sender="user">
                <ChatMessageBubble>{message.text}</ChatMessageBubble>
              </ChatMessage>
            ) : (
              <ChatMessage
                key={message.id}
                sender="assistant"
                name={t('assistantName')}
                avatar={<Icon icon={SparklesIcon} size="md" color="accent" />}>
                <ChatMessageBubble variant="ghost">{message.text}</ChatMessageBubble>
              </ChatMessage>
            ),
          )}
          {pendingText !== null && (
            <ChatMessage sender="user">
              <ChatMessageBubble metadata={<ChatMessageMetadata status="sending" />}>{pendingText}</ChatMessageBubble>
            </ChatMessage>
          )}
        </ChatMessageList>
      </div>
    </ChatLayout>
  );
}
