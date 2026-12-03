'use client';

import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';

/** Titled stand-in for a page whose epic has not landed yet. */
export function PlaceholderPage({title}: {title: string}) {
  const t = useTranslations('Placeholder');
  return (
    <VStack gap={2} padding={6}>
      <Heading level={1}>{title}</Heading>
      <Text type="body" color="secondary">
        {t('body')}
      </Text>
    </VStack>
  );
}
