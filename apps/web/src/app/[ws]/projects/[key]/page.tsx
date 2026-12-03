'use client';

import {use} from 'react';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {Layout, LayoutContent, LayoutHeader} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {ApiError} from '@/api/client';
import {useProject} from '@/api/projects';
import {useTasks} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {ProjectHeader} from '@/components/projects/ProjectHeader';
import {TasksTable} from '@/components/tasks/TasksTable';

/** A project and its tasks as a list. */
export default function ProjectPage({params}: {params: Promise<{ws: string; key: string}>}) {
  const {ws, key} = use(params);
  const t = useTranslations('Project');
  const project = useProject(ws, key);
  const tasks = useTasks(ws, {project: key});
  const members = useMembers(ws);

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
  if (!project.data || !tasks.data || !members.data) {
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
          <ProjectHeader project={project.data.project} />
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={0}>
          <TasksTable ws={ws} tasks={tasks.data.tasks} members={members.data.members} />
        </LayoutContent>
      }
    />
  );
}
