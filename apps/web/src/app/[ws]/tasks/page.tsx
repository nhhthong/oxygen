'use client';

import {use} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {useTasks} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {useWorkspaceHome} from '@/api/workspaces';
import {TasksTable} from '@/components/tasks/TasksTable';

type View = 'all' | 'mine';

/** All tasks of the workspace; `?view=mine` narrows to the signed-in user's. */
export default function TasksPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Tasks');
  const router = useRouter();
  const view: View = useSearchParams().get('view') === 'mine' ? 'mine' : 'all';
  const tasks = useTasks(ws, view === 'mine' ? {assignee: 'me'} : {});
  const members = useMembers(ws);
  const home = useWorkspaceHome(ws);

  let content;
  if (tasks.isError || members.isError || home.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!tasks.data || !members.data || !home.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  } else {
    content = <TasksTable ws={ws} tasks={tasks.data.tasks} members={members.data.members} projects={home.data.projects} />;
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={1}>{t('title')}</Heading>
              {tasks.data && (
                <Text type="supporting" color="secondary">
                  {t('count', {count: tasks.data.tasks.length})}
                </Text>
              )}
            </VStack>
            <TabList
              value={view}
              onChange={(next) => router.replace(next === 'mine' ? `/${ws}/tasks?view=mine` : `/${ws}/tasks`)}
              role="tablist"
              aria-label={t('views.label')}>
              <Tab value="all" label={t('views.all')} />
              <Tab value="mine" label={t('views.mine')} />
            </TabList>
          </VStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={0}>{content}</LayoutContent>}
    />
  );
}
