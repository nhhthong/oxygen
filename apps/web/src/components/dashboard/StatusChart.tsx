'use client';

import {useTranslations} from 'next-intl';
import type {DashboardSummary} from '@oxygen-pm/shared';
import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import '@astryxdesign/charts/charts.css';
import {Card} from '@astryxdesign/core/Card';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';

/** Bar chart of tasks per status category; the counts are also given as a list for screen readers. */
export function StatusChart({byStatus}: {byStatus: DashboardSummary['byStatus']}) {
  const t = useTranslations('Dashboard');
  const data = byStatus.map(({category, count}) => ({label: t(`category.${category}`), count}));
  return (
    <Card padding={4}>
      <Chart
        title={t('byStatus')}
        data={data}
        xKey="label"
        height={240}
        series={[bar('count', {label: t('tasks')})]}
        grid={<ChartGrid />}
        axes={
          <>
            <ChartAxis position="bottom" maxTicks={byStatus.length} />
            <ChartAxis position="left" />
          </>
        }
        tooltip
      />
      <VisuallyHidden>
        <ul aria-label={t('byStatus')}>
          {data.map(({label, count}) => (
            <li key={label}>{t('countLine', {label, count})}</li>
          ))}
        </ul>
      </VisuallyHidden>
    </Card>
  );
}
