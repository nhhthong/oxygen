'use client';

import {useTranslations} from 'next-intl';
import {Heading, Text} from '@astryxdesign/core/Text';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {GITHUB_URL} from '@/lib/links';
import styles from './landing.module.css';

const COMMANDS = `git clone ${GITHUB_URL}.git oxygen
cd oxygen
docker compose up -d`;

export function SelfHost() {
  const t = useTranslations('Landing.selfHost');
  return (
    <section id="self-host" className={styles.page}>
      <div className={styles.selfHostBox}>
        <div className={styles.selfHostCopy}>
          <span className={styles.eyebrow}>{t('eyebrow')}</span>
          <Heading level={2}>{t('title')}</Heading>
          <Text type="body" color="secondary" textWrap="balance">
            {t('body')}
          </Text>
          <div className={styles.chipRow}>
            <span className={styles.chip}>Docker Compose</span>
            <span className={styles.chip}>PostgreSQL</span>
            <span className={styles.chip}>Redis</span>
          </div>
        </div>
        <div style={{minWidth: 0, width: '100%'}}>
          <CodeBlock code={COMMANDS} language="bash" title={t('codeTitle')} />
        </div>
      </div>
    </section>
  );
}
