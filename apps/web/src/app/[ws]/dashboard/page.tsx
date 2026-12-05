'use client';

import {use} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {DashboardRange} from '@oxygen-pm/shared';
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Grid} from '@astryxdesign/core/Grid';
import {useDashboard} from '@/api/dashboard';
import {StatusChart} from '@/components/dashboard/StatusChart';
import {StatCards} from '@/components/dashboard/StatCards';
import {ProjectProgressChart} from '@/components/dashboard/ProjectProgressChart';
import {WorkloadChart} from '@/components/dashboard/WorkloadChart';
import {RecentActivity} from '@/components/dashboard/RecentActivity';

/** The workspace's numbers and charts over a 7, 30 or 90 day range (`?range=`, 7 by default). */
export default function DashboardPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Dashboard');
  const parsedRange = DashboardRange.safeParse(useSearchParams().get('range'));
  const range = parsedRange.success ? parsedRange.data : '7';
  const dashboard = useDashboard(ws, range);
  // Native replaceState: Next syncs useSearchParams to it without a server round trip (see N-3).
  const setRange = (next: string) =>
    window.history.replaceState(null, '', next === '7' ? `/${ws}/dashboard` : `/${ws}/dashboard?range=${next}`);

  let content;
  if (dashboard.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!dashboard.data) {
    content = (
      <Center axis="both" padding={6} role="status" aria-busy="true">
        <VStack gap={2} hAlign="center">
          <Spinner size="lg" aria-label={t('loading')} />
          <Text type="supporting" color="secondary">
            {t('loading')}
          </Text>
        </VStack>
      </Center>
    );
  } else {
    content = (
      <VStack gap={4}>
        <StatCards summary={dashboard.data} />
        <Grid columns={{minWidth: 480}} gap={4}>
          <StatusChart byStatus={dashboard.data.byStatus} />
          <ProjectProgressChart ws={ws} projects={dashboard.data.projects} />
        </Grid>
        <WorkloadChart workload={dashboard.data.workload} />
        <RecentActivity ws={ws} activity={dashboard.data.activity} />
      </VStack>
    );
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <HStack hAlign="between" vAlign="center">
            <Heading level={1}>{t('title')}</Heading>
            <SegmentedControl label={t('range.label')} size="sm" value={range} onChange={setRange}>
              {DashboardRange.options.map((days) => (
                <SegmentedControlItem key={days} value={days} label={t('range.option', {days})} />
              ))}
            </SegmentedControl>
          </HStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={4}>{content}</LayoutContent>}
    />
  );
}
