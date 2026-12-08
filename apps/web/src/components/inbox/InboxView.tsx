'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {InboxIcon} from '@heroicons/react/24/outline';
import type {NotificationType} from '@oxygen-pm/shared';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Spinner} from '@astryxdesign/core/Spinner';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/api/notifications';

type InboxFilter = 'all' | 'unread';

function typeBadgeVariant(type: NotificationType): 'info' | 'purple' | 'blue' | 'orange' | 'neutral' {
  switch (type) {
    case 'assigned':
      return 'blue';
    case 'mentioned':
      return 'orange';
    case 'commented':
      return 'info';
    case 'agent_action':
      return 'purple';
    case 'task_updated':
      return 'neutral';
  }
}

/** Workspace notification inbox with All / Unread filtering, mark-read actions, and deep links to tasks. */
export function InboxView({ws}: {ws: string}) {
  const t = useTranslations('Inbox');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const query = useNotifications(ws, filter === 'unread' ? {unreadOnly: true} : undefined);
  const markRead = useMarkNotificationRead(ws);
  const markAllRead = useMarkAllNotificationsRead(ws);

  const unreadCount = query.data?.unreadCount ?? 0;
  const notifications = query.data?.notifications ?? [];

  let body;
  if (query.isError) {
    body = <Banner status="error" title={t('loadFailed')} />;
  } else if (!query.data) {
    body = (
      <Center axis="both" padding={6} role="status" aria-busy="true">
        <VStack gap={2} hAlign="center">
          <Spinner size="lg" aria-label={t('loading')} />
          <Text type="supporting" color="secondary">
            {t('loading')}
          </Text>
        </VStack>
      </Center>
    );
  } else if (notifications.length === 0) {
    body = (
      <EmptyState
        icon={<Icon icon={InboxIcon} size="lg" />}
        title={filter === 'unread' ? t('empty.unreadTitle') : t('empty.allTitle')}
        description={filter === 'unread' ? t('empty.unreadDescription') : t('empty.allDescription')}
      />
    );
  } else {
    body = (
      <VStack gap={2} role="list" aria-label={t('listLabel')}>
        {notifications.map((n) => {
          const isUnread = n.readAt === null;
          const taskHref = n.taskKey ? `/${ws}/tasks/${n.taskKey}` : null;
          const handleOpenTask = () => {
            if (isUnread) {
              markRead.mutate(n.id);
            }
          };

          return (
            <VStack key={n.id} role="listitem">
              <Card padding={3} variant={isUnread ? 'default' : 'muted'}>
                <VStack gap={2}>
                  <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      {isUnread && <StatusDot variant="accent" label={t('unread')} />}
                      <Badge variant={typeBadgeVariant(n.type)} label={t(`types.${n.type}`)} />
                      {taskHref ? (
                        <Link
                          href={taskHref}
                          weight={isUnread ? 'semibold' : 'normal'}
                          onClick={handleOpenTask}>
                          {n.title}
                        </Link>
                      ) : (
                        <Text type="body" weight={isUnread ? 'semibold' : 'normal'}>
                          {n.title}
                        </Text>
                      )}
                      {n.viaAgent && <Badge variant="purple" label={t('viaAgent')} />}
                    </HStack>
                    <HStack gap={2} vAlign="center">
                      <Timestamp value={n.createdAt} format="relative" type="supporting" color="secondary" />
                      {isUnread && (
                        <Button
                          variant="ghost"
                          size="sm"
                          label={t('markRead')}
                          isDisabled={markRead.isPending && markRead.variables === n.id}
                          onClick={() => markRead.mutate(n.id)}
                        />
                      )}
                    </HStack>
                  </HStack>
                  {n.body && (
                    <Text type="supporting" color="secondary" maxLines={2}>
                      {n.body}
                    </Text>
                  )}
                  {(n.actorName || taskHref) && (
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      {n.actorName && (
                        <Text type="supporting" color="secondary">
                          {n.actorName}
                        </Text>
                      )}
                      {taskHref && n.taskKey && (
                        <Link href={taskHref} type="supporting" onClick={handleOpenTask}>
                          {n.taskKey}
                        </Link>
                      )}
                    </HStack>
                  )}
                </VStack>
              </Card>
            </VStack>
          );
        })}
      </VStack>
    );
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
            <Heading level={1}>{t('title')}</Heading>
            <Button
              variant="secondary"
              size="sm"
              label={t('markAllRead')}
              isDisabled={unreadCount === 0 || markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={4}>
          <VStack gap={4}>
            <TabList
              role="tablist"
              value={filter}
              onChange={(value) => setFilter(value === 'unread' ? 'unread' : 'all')}
              hasDivider>
              <Tab value="all" label={t('tabs.all')} />
              <Tab
                value="unread"
                label={t('tabs.unread')}
                endContent={unreadCount > 0 ? <Badge variant="info" label={unreadCount} /> : undefined}
              />
            </TabList>
            {(markRead.isError || markAllRead.isError) && (
              <Banner status="error" title={t('actionFailed')} />
            )}
            {body}
          </VStack>
        </LayoutContent>
      }
    />
  );
}
