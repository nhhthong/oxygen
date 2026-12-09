'use client';

import {use} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ApiError} from '@/api/client';
import {useProject} from '@/api/projects';
import {useInfiniteTasks} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {ProjectHeader} from '@/components/projects/ProjectHeader';
import {CyclesView} from '@/components/projects/CyclesView';
import {TimelineView} from '@/components/projects/TimelineView';
import {TasksTable} from '@/components/tasks/TasksTable';
import {KanbanBoard} from '@/components/projects/KanbanBoard';

/** A project and its tasks as a list, board (`?view=board`), cycles (`?view=cycles`), or timeline (`?view=timeline`). */
export default function ProjectPage({params}: {params: Promise<{ws: string; key: string}>}) {
  const {ws, key} = use(params);
  const t = useTranslations('Project');
  const tTasks = useTranslations('Tasks');
  const rawView = useSearchParams().get('view');
  const view = rawView === 'board' ? 'board' : rawView === 'cycles' ? 'cycles' : rawView === 'timeline' ? 'timeline' : 'list';
  const project = useProject(ws, key);
  const tasks = useInfiniteTasks(ws, view === 'board' || view === 'timeline' ? {project: key} : {project: key, limit: 50});
  const members = useMembers(ws);
  const router = useRouter();
  const allTasks = tasks.data?.pages.flatMap((page) => page.tasks);

  if (project.error instanceof ApiError && project.error.status === 404) {
    return (
      <Center axis="both" padding={6} style={{minHeight: '100%'}}>
        <EmptyState
          headingLevel={1}
          icon={<Icon icon={QuestionMarkCircleIcon} size="lg" />}
          title={t('notFoundTitle')}
          description={t('notFoundBody', {key})}
          actions={<Button label={t('backToProjects')} variant="secondary" href={`/${ws}/projects`} />}
        />
      </Center>
    );
  }
  if (project.isError || tasks.isError || members.isError) {
    return (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  }
  if (!project.data || !allTasks || !members.data) {
    return (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  }
  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <ProjectHeader
              ws={ws}
              project={project.data.project}
              statuses={project.data.statuses}
              members={members.data.members}
            />
            <TabList
              value={view}
              onChange={(next) =>
                router.replace(
                  next === 'board'
                    ? `/${ws}/projects/${key}?view=board`
                    : next === 'cycles'
                      ? `/${ws}/projects/${key}?view=cycles`
                      : next === 'timeline'
                        ? `/${ws}/projects/${key}?view=timeline`
                        : `/${ws}/projects/${key}`,
                )
              }
              role="tablist"
              aria-label={t('views.label')}>
              <Tab value="list" label={t('views.list')} />
              <Tab value="board" label={t('views.board')} />
              <Tab value="cycles" label={t('views.cycles')} />
              <Tab value="timeline" label={t('views.timeline')} />
            </TabList>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0}>
          {view === 'board' ? (
            <KanbanBoard ws={ws} tasks={allTasks} statuses={project.data.statuses} />
          ) : view === 'cycles' ? (
            <CyclesView ws={ws} projectKey={key} />
          ) : view === 'timeline' ? (
            <TimelineView ws={ws} projectKey={key} tasks={allTasks} />
          ) : (
            <VStack gap={0}>
              <TasksTable ws={ws} tasks={allTasks} members={members.data.members} />
              {tasks.hasNextPage && (
                <Center axis="horizontal" padding={4}>
                  <Button
                    label={tasks.isFetchingNextPage ? tTasks('loadingMore') : tTasks('loadMore')}
                    variant="secondary"
                    size="sm"
                    isLoading={tasks.isFetchingNextPage}
                    onClick={() => void tasks.fetchNextPage()}
                  />
                </Center>
              )}
            </VStack>
          )}
        </LayoutContent>
      }
    />
  );
}
