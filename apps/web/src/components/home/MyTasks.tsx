'use client';

import {useFormatter, useTranslations} from 'next-intl';
import {List, ListItem} from '@astryxdesign/core/List';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useTasks} from '@/api/tasks';

/** The signed-in user's 5 open tasks with the nearest due dates. */
export function MyTasks({ws}: {ws: string}) {
  const t = useTranslations('Home.myTasks');
  const tasks = useTasks(ws, {assignee: 'me', status: 'open', sort: 'due', limit: 5});
  // Local calendar date as YYYY-MM-DD, comparable with `dueDate`.
  const today = new Date().toLocaleDateString('en-CA');

  const header = <Heading level={2}>{t('title')}</Heading>;
  if (tasks.isPending) return <Spinner aria-label={t('loading')} />;
  if (tasks.isError) return <Text type="body" color="secondary">{t('error')}</Text>;
  if (tasks.data.tasks.length === 0) {
    return (
      <List header={header}>
        <ListItem label={t('empty')} />
      </List>
    );
  }
  return (
    <List header={header} hasDividers>
      {tasks.data.tasks.map((task) => (
        <ListItem
          key={task.id}
          label={task.title}
          description={`${task.key} · ${task.status.name}`}
          endContent={
            task.dueDate === null ? (
              <Text type="supporting" color="secondary">{t('noDue')}</Text>
            ) : (
              <DueBadge date={task.dueDate} isOverdue={task.dueDate < today} />
            )
          }
        />
      ))}
    </List>
  );
}

function DueBadge({date, isOverdue}: {date: string; isOverdue: boolean}) {
  const t = useTranslations('Home.myTasks');
  const label = useFormatter().dateTime(new Date(`${date}T00:00:00`), {month: 'short', day: 'numeric'});
  return <Badge variant={isOverdue ? 'error' : 'neutral'} label={isOverdue ? `${t('overdue')} · ${label}` : label} />;
}
