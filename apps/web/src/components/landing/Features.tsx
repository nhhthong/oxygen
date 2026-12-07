'use client';

import type {ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {ChatBubbleLeftRightIcon, CheckCircleIcon, CpuChipIcon, ViewColumnsIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import styles from './landing.module.css';

function KanbanPreview() {
  return (
    <div className={styles.miniPreview} aria-hidden="true">
      <div className={styles.miniKanban}>
        <div className={styles.miniCol}>
          <span className={styles.miniColTitle}>Todo</span>
          <span className={styles.miniTaskCard}>OXY-24</span>
          <span className={styles.miniTaskCard}>OXY-27</span>
        </div>
        <div className={styles.miniCol}>
          <span className={styles.miniColTitle}>In Progress</span>
          <span className={styles.miniTaskCard}>OXY-19</span>
        </div>
        <div className={styles.miniCol}>
          <span className={styles.miniColTitle}>Done</span>
          <span className={styles.miniTaskCard}>OXY-12</span>
          <span className={styles.miniTaskCard}>OXY-15</span>
        </div>
      </div>
    </div>
  );
}

function TasksPreview() {
  return (
    <div className={styles.miniPreview} aria-hidden="true">
      <div className={styles.miniRow}>
        <span>OXY-31 · Auth middleware</span>
        <span className={styles.miniMeta}>High</span>
      </div>
      <div className={styles.miniRow}>
        <span>OXY-32 · S3 upload presign</span>
        <span className={styles.miniMeta}>Medium</span>
      </div>
    </div>
  );
}

function McpPreview() {
  return (
    <div className={styles.miniPreview} aria-hidden="true">
      <div className={styles.miniTerminal}>
        <span className={styles.miniTerminalLine}>$ mcp connect --token oxy_pat_...</span>
        <span className={styles.miniTerminalLine}>→ create_task(project=&quot;OXY&quot;, priority=&quot;high&quot;)</span>
        <span className={styles.miniTerminalLine}>✓ OXY-34 created · logged to audit trail</span>
      </div>
    </div>
  );
}

function ChatPreview() {
  return (
    <div className={styles.miniPreview} aria-hidden="true">
      <div className={styles.miniChatUser}>Summarize open high-priority tasks in OXY</div>
      <div className={styles.miniChatAgent}>2 high-priority tasks are in Progress: OXY-19 and OXY-31.</div>
    </div>
  );
}

const FEATURES: Array<{
  key: 'kanban' | 'tasks' | 'mcp' | 'chat';
  icon: typeof ViewColumnsIcon;
  spanClass: string | undefined;
  preview: () => ReactNode;
}> = [
  {key: 'kanban', icon: ViewColumnsIcon, spanClass: styles.span7, preview: KanbanPreview},
  {key: 'tasks', icon: CheckCircleIcon, spanClass: styles.span5, preview: TasksPreview},
  {key: 'mcp', icon: CpuChipIcon, spanClass: styles.span5, preview: McpPreview},
  {key: 'chat', icon: ChatBubbleLeftRightIcon, spanClass: styles.span7, preview: ChatPreview},
];

export function Features() {
  const t = useTranslations('Landing.features');
  return (
    <section id="features" className={styles.page}>
      <VStack gap={6}>
        <VStack gap={2}>
          <span className={styles.eyebrow}>{t('eyebrow')}</span>
          <h2 className={styles.sectionHeading}>{t('title')}</h2>
        </VStack>
        <div className={styles.bentoGrid}>
          {FEATURES.map(({key, icon, spanClass, preview: Preview}) => (
            <article key={key} className={`${styles.featureCard} ${spanClass ?? ''}`}>
              <div className={styles.featureTop}>
                <div className={styles.featureHeader}>
                  <div className={styles.featureIconWrap}>
                    <Icon icon={icon} size="md" color="accent" />
                  </div>
                  <Heading level={3}>{t(`${key}.title`)}</Heading>
                </div>
                <Text type="body" color="secondary">
                  {t(`${key}.body`)}
                </Text>
              </div>
              <Preview />
            </article>
          ))}
        </div>
      </VStack>
    </section>
  );
}
