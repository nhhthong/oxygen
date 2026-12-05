'use client';

import {useTranslations} from 'next-intl';
import type {DashboardSummary} from '@oxygen-pm/shared';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';

/** One progress bar per project, linking to it: exact values read better as bars than as a chart axis. */
export function ProjectProgressChart({ws, projects}: {ws: string; projects: DashboardSummary['projects']}) {
  const t = useTranslations('Dashboard');
  return (
    <Card padding={4}>
      <VStack gap={4}>
        <Heading level={4} accessibilityLevel={2}>
          {t('projectProgress')}
        </Heading>
        {projects.length === 0 ? (
          <Text type="body" color="secondary">
            {t('noProjects')}
          </Text>
        ) : (
          <VStack gap={3} role="list" aria-label={t('projectProgress')}>
            {projects.map((p) => (
              <VStack key={p.key} gap={1} role="listitem">
                <Link href={`/${ws}/projects/${p.key}`}>{p.name}</Link>
                <ProgressBar label={t('progressLabel', {name: p.name})} isLabelHidden hasValueLabel value={p.progress} />
              </VStack>
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
