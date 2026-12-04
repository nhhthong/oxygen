'use client';

import type {CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {PlusIcon} from '@heroicons/react/24/outline';
import type {Conversation} from '@oxygen-pm/shared';
import {VStack} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';

const sidebarStyle: CSSProperties = {
  width: 240,
  flexShrink: 0,
  borderInlineEnd: '1px solid var(--color-border-subtle, rgba(127, 127, 127, 0.2))',
  overflowY: 'auto',
};

/** Conversation history beside the chat, newest first. */
export function ConversationList({
  ws,
  conversations,
  selectedId,
}: {
  ws: string;
  conversations: Conversation[];
  selectedId: string | null;
}) {
  const t = useTranslations('Chat');
  return (
    <VStack as="nav" aria-label={t('history')} gap={3} padding={3} style={sidebarStyle}>
      <Button label={t('newChat')} variant="secondary" icon={<Icon icon={PlusIcon} size="sm" />} href={`/${ws}/home`} />
      <List header={<Heading level={2}>{t('history')}</Heading>}>
        {conversations.map((c) => (
          <ListItem key={c.id} label={c.title} href={`/${ws}/home?c=${c.id}`} isSelected={c.id === selectedId} />
        ))}
      </List>
    </VStack>
  );
}
