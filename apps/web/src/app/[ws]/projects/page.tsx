'use client';

import {use} from 'react';
import {useTranslations} from 'next-intl';
import {Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useProjects} from '@/api/projects';
import {useMembers} from '@/api/members';
import {ProjectsTable} from '@/components/projects/ProjectsTable';

export default function ProjectsPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Projects');
  const projects = useProjects(ws);
  const members = useMembers(ws);

  let content;
  if (projects.isError || members.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!projects.data || !members.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  } else {
    content = <ProjectsTable ws={ws} projects={projects.data.projects} members={members.data.members} />;
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={1}>
            <Heading level={1}>{t('title')}</Heading>
            {projects.data && (
              <Text type="supporting" color="secondary">
                {t('count', {count: projects.data.projects.length})}
              </Text>
            )}
          </VStack>
        </LayoutHeader>
      }
      content={<LayoutContent padding={0}>{content}</LayoutContent>}
    />
  );
}
