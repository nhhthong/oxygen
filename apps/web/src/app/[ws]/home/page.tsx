'use client';

import {use, type CSSProperties} from 'react';
import {useTranslations} from 'next-intl';
import {FolderIcon, QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Center} from '@astryxdesign/core/Center';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {ApiError} from '@/api/client';
import {useWorkspaceHome} from '@/api/workspaces';

const pageStyle: CSSProperties = {minHeight: '100vh', backgroundColor: 'var(--color-background-body)'};
const contentStyle: CSSProperties = {width: '100%', maxWidth: 720};

/** Arrival point after login and onboarding. The AI chat Home replaces it in the app-shell-home epic. */
export default function WorkspaceHomePage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('WorkspaceHome');
  const home = useWorkspaceHome(ws);

  if (home.isPending) {
    return (
      <Center role="main" axis="both" style={pageStyle}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  }

  if (home.isError) {
    const notFound = home.error instanceof ApiError && home.error.status === 404;
    return (
      <Center role="main" axis="both" padding={6} style={pageStyle}>
        <EmptyState
          headingLevel={1}
          icon={<Icon icon={QuestionMarkCircleIcon} size="lg" />}
          title={notFound ? t('notFoundTitle') : t('errorTitle')}
          description={notFound ? t('notFoundBody', {slug: ws}) : undefined}
          actions={<Button label={t('backHome')} variant="secondary" href="/" />}
        />
      </Center>
    );
  }

  const {workspace, projects} = home.data;
  return (
    <Center role="main" axis="both" padding={6} style={pageStyle}>
      <VStack gap={6} style={contentStyle}>
        <VStack gap={1}>
          <Heading level={1}>{workspace.name}</Heading>
          <Text type="body" color="secondary">
            {t('projects', {count: projects.length})}
          </Text>
        </VStack>
        <VStack gap={3}>
          {projects.map((project) => (
            <Card key={project.id} padding={4}>
              <HStack gap={3} vAlign="center">
                <Icon icon={FolderIcon} size="md" />
                <VStack gap={0}>
                  <Text type="body" weight="bold">
                    {project.name}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {project.key}
                  </Text>
                </VStack>
              </HStack>
            </Card>
          ))}
        </VStack>
      </VStack>
    </Center>
  );
}
