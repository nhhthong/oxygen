'use client';

import {useState, type CSSProperties, type ReactNode} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import type {Task} from '@oxygen-pm/shared';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Divider} from '@astryxdesign/core/Divider';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useCycles} from '@/api/cycles';
import {barFor, makeWindow, parseDate, splitScheduled, weekBuckets, type Bar} from './timelineRange';

const trackStyle: CSSProperties = {position: 'relative', height: 'var(--spacing-8)', width: '100%'};

function barStyle(bar: Bar): CSSProperties {
  return {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: `${bar.leftPct}%`,
    width: `${bar.widthPct}%`,
    minWidth: 'var(--spacing-6)',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
  };
}

function Track({bar, children}: {bar: Bar | null; children: ReactNode}) {
  return (
    <Center style={trackStyle}>
      {bar && (
        <Card padding={1} style={barStyle(bar)}>
          {children}
        </Card>
      )}
    </Center>
  );
}

/** Cycles and dated tasks plotted over a navigable window of weeks, plus an unscheduled list. */
export function TimelineView({ws, projectKey, tasks}: {ws: string; projectKey: string; tasks: Task[]}) {
  const t = useTranslations('Timeline');
  const locale = useLocale();
  const cycles = useCycles(ws, projectKey);
  const [offset, setOffset] = useState(0);
  const [now] = useState(() => Date.now());
  const windowRange = makeWindow(now, offset);
  const weeks = weekBuckets(windowRange);
  const {scheduled, unscheduled} = splitScheduled(tasks);
  const fmt = (ms: number) =>
    new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric', timeZone: 'UTC'}).format(ms);

  if (cycles.isError) {
    return (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  }
  if (!cycles.data) {
    return (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  }
  const cycleBars = cycles.data.cycles
    .map((c) => ({cycle: c, bar: barFor(windowRange, parseDate(c.startDate), parseDate(c.endDate))}))
    .filter((x) => x.bar);
  const taskBars = scheduled
    .map((task) => {
      const due = parseDate(task.dueDate as string);
      return {task, bar: barFor(windowRange, due, due)};
    })
    .filter((x) => x.bar);

  return (
    <VStack gap={4} padding={4}>
      <HStack gap={2} vAlign="center" hAlign="between">
        <Heading level={2}>
          {t('range', {from: fmt(windowRange.start), to: fmt(windowRange.end - 86_400_000)})}
        </Heading>
        <HStack gap={2}>
          <Button label={t('previous')} variant="secondary" size="sm" onClick={() => setOffset((o) => o - 4)} />
          <Button label={t('today')} variant="secondary" size="sm" onClick={() => setOffset(0)} />
          <Button label={t('next')} variant="secondary" size="sm" onClick={() => setOffset((o) => o + 4)} />
        </HStack>
      </HStack>
      <HStack gap={0} aria-hidden>
        {weeks.map((w) => (
          <Center key={w.label} style={{width: `${w.widthPct}%`}}>
            <Text type="supporting">{fmt(w.start)}</Text>
          </Center>
        ))}
      </HStack>
      <Divider />
      <VStack gap={2} role="region" aria-label={t('cyclesHeading')}>
        <Heading level={3}>
          {t('cyclesHeading')}
        </Heading>
        {cycleBars.length === 0 ? (
          <Text type="body">{t('noCycles')}</Text>
        ) : (
          cycleBars.map(({cycle, bar}) => (
            <Track key={cycle.id} bar={bar}>
              <HStack gap={1} vAlign="center">
                <Text type="body">{cycle.name}</Text>
                <Badge label={t(`status.${cycle.status}`)} variant="neutral" />
              </HStack>
            </Track>
          ))
        )}
      </VStack>
      <VStack gap={2} role="region" aria-label={t('scheduledHeading')}>
        <Heading level={3}>
          {t('scheduledHeading')}
        </Heading>
        {taskBars.length === 0 ? (
          <Text type="body">{t('noScheduled')}</Text>
        ) : (
          taskBars.map(({task, bar}) => (
            <Track key={task.id} bar={bar}>
              <Link href={`/${ws}/tasks/${task.key}`}>{`${task.key} ${task.title}`}</Link>
            </Track>
          ))
        )}
      </VStack>
      <VStack gap={2} role="region" aria-label={t('unscheduledHeading')}>
        <HStack gap={2} vAlign="center">
          <Heading level={3}>
            {t('unscheduledHeading')}
          </Heading>
          <Badge label={String(unscheduled.length)} variant="neutral" />
        </HStack>
        {unscheduled.length === 0 ? (
          <Text type="body">{t('noUnscheduled')}</Text>
        ) : (
          <VStack gap={1} role="list">
            {unscheduled.map((task) => (
              <HStack key={task.id} gap={2} role="listitem">
                <Link href={`/${ws}/tasks/${task.key}`}>{`${task.key} ${task.title}`}</Link>
              </HStack>
            ))}
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}
