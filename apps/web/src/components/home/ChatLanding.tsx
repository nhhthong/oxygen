'use client';

import type {CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {SparklesIcon} from '@heroicons/react/24/outline';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {ChatComposer} from '@astryxdesign/core/Chat';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Icon} from '@astryxdesign/core/Icon';

const SUGGESTIONS = ['week', 'today', 'blockers', 'create'] as const;
const composerStyle: CSSProperties = {minHeight: 72, borderRadius: 20};
const headerStyle: CSSProperties = {textAlign: 'center'};
const chipListStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: 8,
};

/** Minimal AI chat landing (Gemini / ChatGPT / Claude style): centered greeting, composer, and compact prompt chips. */
export function ChatLanding({
  firstName,
  value,
  onChange,
  onSubmit,
  isDisabled,
  error,
}: {
  firstName: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  isDisabled: boolean;
  error: string | null;
}) {
  const t = useTranslations('Home');
  return (
    <VStack gap={5}>
      <VStack gap={2} hAlign="center" style={headerStyle}>
        <HStack gap={2} vAlign="center" hAlign="center">
          <Icon icon={SparklesIcon} size="md" color="accent" />
          <Text type="large" color="secondary" as="p">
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
        status={error ? {type: 'error', message: error} : undefined}
        style={composerStyle}
      />
      <div role="list" aria-label={t('suggestionsLabel')} style={chipListStyle}>
        {SUGGESTIONS.map((id) => (
          <div role="listitem" key={id}>
            <ClickableCard
              label={t(`suggestions.${id}.heading`)}
              variant="muted"
              padding={2}
              onClick={() => onChange(t(`suggestions.${id}.prompt`))}>
              <Heading level={4}>{t(`suggestions.${id}.heading`)}</Heading>
            </ClickableCard>
          </div>
        ))}
      </div>
    </VStack>
  );
}
