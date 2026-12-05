'use client';

import {useTranslations} from 'next-intl';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {GITHUB_URL} from '@/lib/links';

const COMMANDS = `git clone ${GITHUB_URL}.git oxygen
cd oxygen
docker compose up -d`;

export function SelfHost() {
  const t = useTranslations('Landing.selfHost');
  return (
    <VStack gap={4} hAlign="center" style={{width: '100%', maxWidth: 720, marginInline: 'auto'}}>
      <Heading level={2} justify="center">
        {t('title')}
      </Heading>
      <Text type="body" color="secondary" justify="center" textWrap="balance">
        {t('body')}
      </Text>
      <VStack style={{width: '100%'}}>
        <CodeBlock code={COMMANDS} language="bash" title={t('codeTitle')} />
      </VStack>
    </VStack>
  );
}
