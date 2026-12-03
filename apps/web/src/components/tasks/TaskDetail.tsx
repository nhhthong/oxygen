'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import type {Project, TaskDetail as Detail} from '@oxygen-pm/shared';
import {HStack, Layout, LayoutContent, LayoutHeader, LayoutPanel, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Markdown} from '@astryxdesign/core/Markdown';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {ApiError} from '@/api/client';
import {useTask} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {useWorkspaceHome} from '@/api/workspaces';

/** Astryx `work-item-detail`: description, attachments, comments and activity, with properties beside them. */
export function TaskDetail({ws, taskKey, variant = 'page'}: {ws: string; taskKey: string; variant?: 'page' | 'drawer'}) {
  const t = useTranslations('TaskDetail');
  const detail = useTask(ws, taskKey);
  const members = useMembers(ws);
  const home = useWorkspaceHome(ws);

  if (detail.error instanceof ApiError && detail.error.status === 404) {
    return (
      <Center axis="both" padding={6} style={{minHeight: '100%'}}>
        <EmptyState
          headingLevel={1}
          icon={<Icon icon={QuestionMarkCircleIcon} size="lg" />}
          title={t('notFoundTitle')}
          description={t('notFoundBody', {key: taskKey})}
          actions={<Button label={t('backToTasks')} variant="secondary" href={`/${ws}/tasks`} />}
        />
      </Center>
    );
  }
  if (detail.isError || members.isError || home.isError) {
    return (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  }
  if (!detail.data || !members.data || !home.data) {
    return (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  }
  const nameOf = (id: string | null) => members.data.members.find((m) => m.id === id)?.name;
  const header = (
    <VStack gap={1}>
      <Text type="supporting" color="secondary">
        {detail.data.task.key}
      </Text>
      <Heading level={1}>{detail.data.task.title}</Heading>
    </VStack>
  );
  const properties = (
    <Properties detail={detail.data} nameOf={nameOf} project={home.data.projects.find((p) => p.id === detail.data.task.projectId)} />
  );
  const sections = (
    <>
      <Section title={t('description')}>
        {detail.data.task.description ? (
          <Markdown>{detail.data.task.description}</Markdown>
        ) : (
          <Text type="body" color="secondary">
            {t('noDescription')}
          </Text>
        )}
      </Section>
      <Divider />
      <Attachments />
      <Divider />
      <Activity detail={detail.data} nameOf={nameOf} />
    </>
  );

  // The drawer is narrow: one column, properties right under the title.
  if (variant === 'drawer') {
    return (
      <VStack gap={6} padding={6}>
        {header}
        {properties}
        <Divider />
        {sections}
      </VStack>
    );
  }
  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader padding={6} hasDivider>
          {header}
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={6}>{sections}</VStack>
        </LayoutContent>
      }
      end={
        <LayoutPanel width={320} padding={6} role="complementary" hasDivider>
          {properties}
        </LayoutPanel>
      }
    />
  );
}

function Section({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <VStack gap={3}>
      <Heading level={2}>{title}</Heading>
      {children}
    </VStack>
  );
}

/** UI only: chosen files are listed but never uploaded in phase 1. */
function Attachments() {
  const t = useTranslations('TaskDetail');
  const [files, setFiles] = useState<File[]>([]);
  return (
    <Section title={t('attachments')}>
      <FileInput
        label={t('attachmentsLabel')}
        description={t('attachmentsHint')}
        mode="dropzone"
        isMultiple
        maxSize={25 * 1024 * 1024}
        value={files}
        onChange={(next) => setFiles(next === null ? [] : Array.isArray(next) ? next : [next])}
      />
    </Section>
  );
}

type NameOf = (id: string | null) => string | undefined;

function Activity({detail, nameOf}: {detail: Detail; nameOf: NameOf}) {
  const t = useTranslations('TaskDetail');
  return (
    <Section title={t('activity')}>
      <VStack gap={5} role="list">
        {detail.activity.map((entry) => {
          const author = nameOf(entry.actorId) ?? entry.actorId;
          const comment =
            entry.type === 'commented'
              ? detail.comments.find((c) => c.authorId === entry.actorId && c.createdAt === entry.createdAt)
              : undefined;
          return (
            <HStack key={entry.id} gap={3} vAlign="start" role="listitem">
              <Avatar name={author} size="sm" tooltip={false} />
              <StackItem size="fill">
                <VStack gap={1}>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="body" weight="semibold">
                      {author}
                    </Text>
                    <Text type="supporting" color="secondary">
                      {t(`events.${entry.type}`)}
                    </Text>
                    {entry.viaAgent && <Badge variant="purple" label={t('viaAgent')} />}
                    <StackItem size="fill" />
                    <Timestamp value={entry.createdAt} format="relative" type="supporting" color="secondary" />
                  </HStack>
                  {comment && (
                    <Card variant="muted" padding={3}>
                      <Text type="body">{comment.body}</Text>
                    </Card>
                  )}
                </VStack>
              </StackItem>
            </HStack>
          );
        })}
      </VStack>
    </Section>
  );
}

function Properties({detail: {task}, nameOf, project}: {detail: Detail; nameOf: NameOf; project?: Project}) {
  const t = useTranslations('TaskDetail');
  const tTasks = useTranslations('Tasks');
  const person = (id: string | null) => {
    const name = nameOf(id);
    return name ? (
      <HStack gap={2} vAlign="center">
        <Avatar name={name} size="xsm" tooltip={false} />
        <Text type="body">{name}</Text>
      </HStack>
    ) : (
      <Text type="body">{tTasks('unassigned')}</Text>
    );
  };
  return (
    <VStack gap={4}>
      <Heading level={2}>{t('details')}</Heading>
      <MetadataList>
        <MetadataListItem label={t('fields.status')}>
          <Text type="body">{task.status.name}</Text>
        </MetadataListItem>
        <MetadataListItem label={t('fields.priority')}>
          <Text type="body">{tTasks(`priority.${task.priority}`)}</Text>
        </MetadataListItem>
        <MetadataListItem label={t('fields.assignee')}>{person(task.assigneeId)}</MetadataListItem>
        <MetadataListItem label={t('fields.creator')}>{person(task.creatorId)}</MetadataListItem>
        <MetadataListItem label={t('fields.project')}>
          <Text type="body">{project?.name ?? t('none')}</Text>
        </MetadataListItem>
        <MetadataListItem label={t('fields.dueDate')}>
          {task.dueDate ? <Timestamp value={task.dueDate} format="date" type="body" color="primary" /> : <Text type="body">{t('none')}</Text>}
        </MetadataListItem>
        <MetadataListItem label={t('fields.labels')}>
          {task.labels.length > 0 ? (
            <HStack gap={1} wrap="wrap">
              {task.labels.map((label) => (
                <Badge key={label} label={label} />
              ))}
            </HStack>
          ) : (
            <Text type="body">{t('none')}</Text>
          )}
        </MetadataListItem>
        <MetadataListItem label={t('fields.created')}>
          <Timestamp value={task.createdAt} format="date" type="body" color="primary" />
        </MetadataListItem>
        <MetadataListItem label={t('fields.updated')}>
          <Timestamp value={task.updatedAt} format="date" type="body" color="primary" />
        </MetadataListItem>
      </MetadataList>
    </VStack>
  );
}
