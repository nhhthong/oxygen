'use client';

import {useTranslations} from 'next-intl';
import type {DashboardSummary} from '@oxygen-pm/shared';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';

/** The four headline tiles of the Astryx `dashboard` template: label above a large number. */
export function StatCards({summary}: {summary: DashboardSummary}) {
  const t = useTranslations('Dashboard.stats');
  const {open, overdue, doneInRange, activeProjects} = summary.stats;
  const tiles = [
    {id: 'open', label: t('open'), value: open},
    {id: 'overdue', label: t('overdue'), value: overdue},
    {id: 'done', label: t('doneInRange', {days: summary.range}), value: doneInRange},
    {id: 'projects', label: t('activeProjects'), value: activeProjects},
  ];
  return (
    <Grid columns={{minWidth: 200}} gap={4} role="list" aria-label={t('label')}>
      {tiles.map((tile) => (
        <Card key={tile.id} role="listitem" aria-label={tile.label}>
          <VStack gap={2}>
            <Heading level={4} accessibilityLevel={2}>
              {tile.label}
            </Heading>
            <Heading level={2} accessibilityLevel={3}>
              {tile.value}
            </Heading>
          </VStack>
        </Card>
      ))}
    </Grid>
  );
}
