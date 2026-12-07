'use client';

import {useTranslations} from 'next-intl';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Divider} from '@astryxdesign/core/Divider';
import {LocaleSwitcher} from '@/components/LocaleSwitcher';
import {GITHUB_URL} from '@/lib/links';
import styles from './landing.module.css';

export function Footer() {
  const t = useTranslations('Landing.footer');
  return (
    <VStack gap={5} as="footer" className={styles.page} style={{paddingBottom: 16}}>
      <Divider />
      <HStack gap={4} vAlign="center" hAlign="between" wrap="wrap">
        <HStack gap={3} vAlign="center" wrap="wrap">
          <Text type="supporting" color="primary" weight="semibold">
            Oxygen
          </Text>
          <Text type="supporting" color="secondary">
            {t('license')}
          </Text>
        </HStack>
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
