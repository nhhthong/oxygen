'use client';

import type {CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {SparklesIcon} from '@heroicons/react/24/outline';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {ChatComposer} from '@astryxdesign/core/Chat';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Grid} from '@astryxdesign/core/Grid';
import {Icon} from '@astryxdesign/core/Icon';

const SUGGESTIONS = ['week', 'today', 'blockers', 'create'] as const;
const composerStyle: CSSProperties = {minHeight: 84};

/** Astryx `ai-chat-landing`: greeting, a large prompt box and suggested prompts that fill it. */
export function ChatLanding({
  firstName,
  value,
  onChange,
  onSubmit,
  isDisabled,
}: {
  firstName: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  isDisabled: boolean;
}) {
  const t = useTranslations('Home');
  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          <Icon icon={SparklesIcon} size="md" color="accent" />
          <Text type="large" as="p">
            {t('greeting', {name: firstName})}
          </Text>
        </HStack>
        <Text type="display-2" as="h1">
          {t('title')}
        </Text>
      </VStack>
      <ChatComposer
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        isDisabled={isDisabled}
        placeholder={t('placeholder')}
        style={composerStyle}
      />
      <Grid columns={{minWidth: 240}} gap={3} role="list" aria-label={t('suggestionsLabel')}>
        {SUGGESTIONS.map((id) => (
          <div role="listitem" key={id}>
            <ClickableCard
              label={t(`suggestions.${id}.heading`)}
              variant="muted"
              padding={3}
              onClick={() => onChange(t(`suggestions.${id}.prompt`))}>
              <VStack gap={0.5}>
                <Heading level={4}>{t(`suggestions.${id}.heading`)}</Heading>
                <Text type="body" color="secondary" size="xsm">
                  {t(`suggestions.${id}.prompt`)}
                </Text>
              </VStack>
            </ClickableCard>
          </div>
        ))}
      </Grid>
    </VStack>
  );
}
