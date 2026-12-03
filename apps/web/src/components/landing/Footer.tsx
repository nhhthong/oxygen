'use client';

import {useTranslations} from 'next-intl';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Divider} from '@astryxdesign/core/Divider';
import {LocaleSwitcher} from '@/components/LocaleSwitcher';
import {GITHUB_URL} from '@/lib/links';

export function Footer() {
  const t = useTranslations('Landing.footer');
  return (
    <VStack gap={4} as="footer" style={{width: '100%', maxWidth: 1200, marginInline: 'auto'}}>
      <Divider />
      <HStack gap={4} vAlign="center" hAlign="between" wrap="wrap">
        <Text type="supporting" color="secondary">
          {t('license')}
        </Text>
        <HStack gap={4} vAlign="center" wrap="wrap">
          <Link href={GITHUB_URL} type="supporting">
            GitHub
          </Link>
          <LocaleSwitcher />
        </HStack>
      </HStack>
    </VStack>
  );
}
