'use client';

import {useTranslations} from 'next-intl';
import type {DashboardSummary} from '@oxygen-pm/shared';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Badge} from '@astryxdesign/core/Badge';
import {Timestamp} from '@astryxdesign/core/Timestamp';

/** The latest task activity in the range: who did what to which task, and when; agent changes are marked. */
export function RecentActivity({ws, activity}: {ws: string; activity: DashboardSummary['activity']}) {
  const t = useTranslations('Dashboard');
  const tEvents = useTranslations('TaskDetail');
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={3} accessibilityLevel={2}>
          {t('activity')}
        </Heading>
        {activity.length === 0 ? (
          <Text type="body" color="secondary">
            {t('noActivity')}
          </Text>
        ) : (
          <VStack gap={2} role="list" aria-label={t('activity')}>
            {activity.map((entry) => (
              <HStack key={entry.id} gap={2} vAlign="center" hAlign="between" role="listitem">
                <HStack gap={1} vAlign="center" wrap="wrap">
                  <Text type="body">
                    {entry.actorName} {tEvents(`events.${entry.type}`)}
                  </Text>
                  <Link href={`/${ws}/tasks/${entry.taskKey}`}>
                    {entry.taskKey} {entry.taskTitle}
                  </Link>
                  {entry.viaAgent && <Badge variant="purple" label={tEvents('viaAgent')} />}
                </HStack>
                <Timestamp value={entry.createdAt} format="relative" type="supporting" color="secondary" />
              </HStack>
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
