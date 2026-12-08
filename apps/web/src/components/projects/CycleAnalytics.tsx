'use client';

import {useTranslations} from 'next-intl';
import type {Cycle} from '@oxygen-pm/shared';
import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';
import '@astryxdesign/charts/charts.css';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Grid} from '@astryxdesign/core/Grid';
import {VStack} from '@astryxdesign/core/Layout';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useCycleAnalytics} from '@/api/cycles';

function pct(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

/** Progress stats, burndown line chart, and project velocity bar chart for a selected cycle. */
export function CycleAnalytics({ws, projectKey, cycle}: {ws: string; projectKey: string; cycle: Cycle}) {
  const t = useTranslations('Cycles.analytics');
  const query = useCycleAnalytics(ws, projectKey, cycle.id);

  if (query.isError) {
    return (
      <Card padding={4}>
        <Text type="body">{t('loadFailed')}</Text>
      </Card>
    );
  }

  if (!query.data) {
    return (
      <Card padding={4}>
        <Center axis="both" padding={4}>
          <Spinner size="md" aria-label={t('loading')} />
        </Center>
      </Card>
    );
  }

  const analytics = query.data;
  const tasksPercent = pct(analytics.completedTasks, analytics.totalTasks);
  const estimatePercent = pct(analytics.completedEstimate, analytics.totalEstimate);

  const burndownData = analytics.burndown.map((pt) => ({
    label: pt.date.slice(5),
    date: pt.date,
    ideal: pt.ideal,
    remaining: pt.remaining,
    scope: pt.scope,
  }));

  const velocityData = analytics.velocity.map((v) => ({
    name: v.name,
    completedTasks: v.completedTasks,
    totalTasks: v.totalTasks,
  }));

  return (
    <VStack gap={4} role="region" aria-label={t('heading', {name: cycle.name})}>
      <Heading level={3}>{t('heading', {name: cycle.name})}</Heading>

      <Grid columns={{minWidth: 220}} gap={4} role="list" aria-label={t('statsLabel')}>
        <Card padding={4} role="listitem" aria-label={t('tasksCompleted')}>
          <VStack gap={2}>
            <Heading level={4} accessibilityLevel={4}>
              {t('tasksCompleted')}
            </Heading>
            <Heading level={2} accessibilityLevel={4}>
              {t('tasksRatio', {
                done: analytics.completedTasks,
                total: analytics.totalTasks,
                percent: tasksPercent,
              })}
            </Heading>
          </VStack>
        </Card>

        <Card padding={4} role="listitem" aria-label={t('estimateCompleted')}>
          <VStack gap={2}>
            <Heading level={4} accessibilityLevel={4}>
              {t('estimateCompleted')}
            </Heading>
            <Heading level={2} accessibilityLevel={4}>
              {t('estimateRatio', {
                done: analytics.completedEstimate,
                total: analytics.totalEstimate,
                percent: estimatePercent,
              })}
            </Heading>
          </VStack>
        </Card>
      </Grid>

      <Grid columns={{minWidth: 320}} gap={4}>
        <Card padding={4}>
          {burndownData.length === 0 ? (
            <VStack gap={2}>
              <Heading level={4} accessibilityLevel={4}>
                {t('burndownTitle')}
              </Heading>
              <Text type="body" color="secondary">
                {t('burndownEmpty')}
              </Text>
            </VStack>
          ) : (
            <>
              <Chart
                title={t('burndownTitle')}
                subtitle={t('burndownSubtitle')}
                data={burndownData}
                xKey="label"
                height={240}
                series={[
                  line('ideal', {label: t('ideal')}),
                  line('remaining', {label: t('remaining'), dots: true}),
                ]}
                grid={<ChartGrid />}
                axes={
                  <>
                    <ChartAxis position="bottom" maxTicks={6} />
                    <ChartAxis position="left" />
                  </>
                }
                legend
                tooltip
              />
              <VisuallyHidden>
                <ul aria-label={t('burndownTitle')}>
                  {burndownData.map((pt) => (
                    <li key={pt.date}>
                      {t('burndownPoint', {date: pt.date, remaining: pt.remaining, ideal: pt.ideal})}
                    </li>
                  ))}
                </ul>
              </VisuallyHidden>
            </>
          )}
        </Card>

        <Card padding={4}>
          {velocityData.length === 0 ? (
            <VStack gap={2}>
              <Heading level={4} accessibilityLevel={4}>
                {t('velocityTitle')}
              </Heading>
              <Text type="body" color="secondary">
                {t('velocityEmpty')}
              </Text>
            </VStack>
          ) : (
            <>
              <Chart
                title={t('velocityTitle')}
                subtitle={t('velocitySubtitle')}
                data={velocityData}
                xKey="name"
                height={240}
                series={[
                  bar('completedTasks', {label: t('completedTasks'), group: 'velocity'}),
                  bar('totalTasks', {label: t('totalTasks'), group: 'velocity'}),
                ]}
                grid={<ChartGrid />}
                axes={
                  <>
                    <ChartAxis position="bottom" maxTicks={velocityData.length} />
                    <ChartAxis position="left" />
                  </>
                }
                legend
                tooltip
              />
              <VisuallyHidden>
                <ul aria-label={t('velocityTitle')}>
                  {velocityData.map((v) => (
                    <li key={v.name}>
                      {t('velocityPoint', {
                        name: v.name,
                        completed: v.completedTasks,
                        total: v.totalTasks,
                      })}
                    </li>
                  ))}
                </ul>
              </VisuallyHidden>
            </>
          )}
        </Card>
      </Grid>
    </VStack>
  );
}
