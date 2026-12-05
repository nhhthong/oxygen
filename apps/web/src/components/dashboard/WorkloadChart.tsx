'use client';

import {useTranslations} from 'next-intl';
import type {DashboardSummary} from '@oxygen-pm/shared';
import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import '@astryxdesign/charts/charts.css';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

const shortName = (name: string) => {
  const [first, ...rest] = name.split(' ');
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : name;
};

/** Bar chart of open tasks per person; the counts are also given as a list for screen readers. */
export function WorkloadChart({workload}: {workload: DashboardSummary['workload']}) {
  const t = useTranslations('Dashboard');
  const full = workload.map((w) => ({label: w.name ?? t('unassigned'), open: w.open}));
  // Axis labels stay short so nine people fit: "Tiara Cummerata" becomes "Tiara C.".
  const data = workload.map((w) => ({label: w.name ? shortName(w.name) : t('unassigned'), open: w.open}));
  return (
    <Card padding={4}>
      {workload.length === 0 ? (
        <VStack gap={3}>
          <Heading level={4} accessibilityLevel={2}>
            {t('workload')}
          </Heading>
          <Text type="body" color="secondary">
            {t('noTasks')}
          </Text>
        </VStack>
      ) : (
        <>
          <Chart
            title={t('workload')}
            data={data}
            xKey="label"
            height={240}
            series={[bar('open', {label: t('openTasks')})]}
            grid={<ChartGrid />}
            axes={
              <>
                <ChartAxis position="bottom" maxTicks={data.length} />
                <ChartAxis position="left" />
              </>
            }
            tooltip
          />
          <VisuallyHidden>
            <ul aria-label={t('workload')}>
              {full.map(({label, open}) => (
                <li key={label}>{t('countLine', {label, count: open})}</li>
              ))}
            </ul>
          </VisuallyHidden>
        </>
      )}
    </Card>
  );
}
