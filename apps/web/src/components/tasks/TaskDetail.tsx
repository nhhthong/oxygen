'use client';

import {useState, type ComponentProps} from 'react';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {canDeleteTask, TaskPriority, type Project, type TaskDetail as Detail, type UpdateTaskRequest} from '@oxygen-pm/shared';
import {HStack, Layout, LayoutContent, LayoutHeader, LayoutPanel, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {DateInput} from '@astryxdesign/core/DateInput';
import {FileInput} from '@astryxdesign/core/FileInput';
import {Link} from '@astryxdesign/core/Link';
import {Markdown} from '@astryxdesign/core/Markdown';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Timestamp} from '@astryxdesign/core/Timestamp';
import {useSession} from '@/api/auth';
import {ApiError} from '@/api/client';
import {useProject} from '@/api/projects';
import {useAddComment, useDeleteTask, useTask, useUpdateTask, useUploadAttachment} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {useWorkspaceHome} from '@/api/workspaces';

/** Astryx `work-item-detail`: description, attachments, comments and activity, with properties beside them. */
export function TaskDetail({ws, taskKey, variant = 'page'}: {ws: string; taskKey: string; variant?: 'page' | 'drawer'}) {
  const t = useTranslations('TaskDetail');
  const router = useRouter();
  const session = useSession().data;
  const detail = useTask(ws, taskKey);
  const members = useMembers(ws);
  const home = useWorkspaceHome(ws);
  const update = useUpdateTask(ws);
  const remove = useDeleteTask(ws);
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);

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
  const {task} = detail.data;
  const role = session?.workspaces.find((w) => w.slug === ws)?.role;
  const canDelete = Boolean(session && role && canDeleteTask(role, session.user.id, task.creatorId));
  const save: Save = (change) => update.mutateAsync({key: task.key, ...change});
  const confirmDelete = () =>
    remove.mutate(task.key, {
      onSuccess: () => {
        setConfirmingDelete(false);
        if (variant === 'drawer') router.back();
        else router.replace(`/${ws}/tasks`);
      },
      onError: () => setConfirmingDelete(false),
    });
  const header = (
    <VStack gap={1}>
      <HStack gap={2} vAlign="center" hAlign="between">
        <Text type="supporting" color="secondary">
          {task.key}
        </Text>
        {canDelete && (
          <Button label={t('delete')} variant="ghost" size="sm" onClick={() => setConfirmingDelete(true)} />
        )}
      </HStack>
      <Title key={task.id} title={task.title} save={save} />
      {update.isError && <Banner status="error" title={t('saveFailed')} />}
      {remove.isError && <Banner status="error" title={t('deleteFailed')} />}
    </VStack>
  );
  const confirmDialog = (
    <AlertDialog
      isOpen={isConfirmingDelete}
      onOpenChange={setConfirmingDelete}
      title={t('deleteTitle', {key: task.key})}
      description={t('deleteDescription')}
      actionLabel={t('delete')}
      cancelLabel={t('cancel')}
      isActionLoading={remove.isPending}
      onAction={confirmDelete}
    />
  );
  const properties = (
    <Properties
      ws={ws}
      detail={detail.data}
      members={members.data.members}
      nameOf={nameOf}
      project={home.data.projects.find((p) => p.id === task.projectId)}
      save={save}
    />
  );
  const sections = (
    <>
      <Description key={task.id} description={task.description} save={save} />
      <Divider />
      <Attachments ws={ws} detail={detail.data} />
      <Divider />
      <Activity ws={ws} detail={detail.data} nameOf={nameOf} />
    </>
  );

  // The drawer is narrow: one column, properties right under the title.
  if (variant === 'drawer') {
    return (
      <>
        <VStack gap={6} padding={6}>
          {header}
          {properties}
          <Divider />
          {sections}
        </VStack>
        {confirmDialog}
      </>
    );
  }
  return (
    <>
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
      {confirmDialog}
    </>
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

/** Saves a change to the open task; rejects when the API refuses it (the header shows the error). */
type Save = (change: UpdateTaskRequest) => Promise<unknown>;

/** Resolves to true when saved, so an editor stays open with its text after a failure. */
const saved = (save: Promise<unknown>) =>
  save.then(
    () => true,
    () => false,
  );

function Title({title, save}: {title: string; save: Save}) {
  const t = useTranslations('TaskDetail');
  const [draft, setDraft] = useState<string | null>(null);
  const submit = async () => {
    const next = draft?.trim();
    if (!next) return;
    if (next === title || (await saved(save({title: next})))) setDraft(null);
  };
  if (draft === null) {
    return (
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Heading level={1}>{title}</Heading>
        <Button label={t('editTitle')} variant="ghost" size="sm" onClick={() => setDraft(title)} />
      </HStack>
    );
  }
  return (
    <VStack gap={2}>
      <TextInput label={t('titleLabel')} isLabelHidden value={draft} onChange={setDraft} onEnter={submit} />
      <HStack gap={2}>
        <Button label={t('save')} variant="primary" size="sm" onClick={submit} />
        <Button label={t('cancel')} variant="ghost" size="sm" onClick={() => setDraft(null)} />
      </HStack>
    </VStack>
  );
}

/** Markdown; clicking it (or the Edit button) opens the editor. */
function Description({description, save}: {description: string; save: Save}) {
  const t = useTranslations('TaskDetail');
  const [draft, setDraft] = useState<string | null>(null);
  const edit = () => setDraft(description);
  const submit = async () => {
    if (draft !== null && (await saved(save({description: draft})))) setDraft(null);
  };
  return (
    <Section title={t('description')}>
      {draft === null ? (
        <VStack gap={2} hAlign="start">
          <VStack
            width="100%"
            style={{cursor: 'text'}}
            onClick={(event: React.MouseEvent) => {
              if (!(event.target as HTMLElement).closest('a, button')) edit();
            }}>
            {description ? (
              <Markdown>{description}</Markdown>
            ) : (
              <Text type="body" color="secondary">
                {t('noDescription')}
              </Text>
            )}
          </VStack>
          <Button label={t('editDescription')} variant="secondary" size="sm" onClick={edit} />
        </VStack>
      ) : (
        <VStack gap={2}>
          <TextArea label={t('description')} isLabelHidden value={draft} onChange={setDraft} rows={8} hasAutoFocus />
          <HStack gap={2}>
            <Button label={t('save')} variant="primary" size="sm" onClick={submit} />
            <Button label={t('cancel')} variant="ghost" size="sm" onClick={() => setDraft(null)} />
          </HStack>
        </VStack>
      )}
    </Section>
  );
}

function Attachments({ws, detail}: {ws: string; detail: Detail}) {
  const t = useTranslations('TaskDetail');
  const upload = useUploadAttachment(ws, detail.task.key);
  const send = async (next: File | File[] | null) => {
    for (const file of next === null ? [] : Array.isArray(next) ? next : [next]) {
      if (!(await saved(upload.mutateAsync(file)))) return;
    }
  };
  return (
    <Section title={t('attachments')}>
      {(detail.attachments ?? []).map((attachment) => (
        // A plain anchor: the Next router must not handle a file download.
        <Link key={attachment.id} as="a" href={attachment.downloadUrl} download={attachment.filename}>
          {attachment.filename}
        </Link>
      ))}
      <FileInput
        label={t('attachmentsLabel')}
        description={t('attachmentsHint')}
        mode="dropzone"
        isMultiple
        maxSize={25 * 1024 * 1024}
        value={[]}
        isLoading={upload.isPending}
        status={upload.isError ? {type: 'error', message: t('uploadFailed')} : undefined}
        onChange={send}
      />
    </Section>
  );
}

type NameOf = (id: string | null) => string | undefined;

function Activity({ws, detail, nameOf}: {ws: string; detail: Detail; nameOf: NameOf}) {
  const t = useTranslations('TaskDetail');
  // Each comment writes one `commented` entry, both oldest first. Their timestamps differ by milliseconds.
  const commentedIds = detail.activity.filter((entry) => entry.type === 'commented').map((entry) => entry.id);
  return (
    <Section title={t('activity')}>
      <VStack gap={5} role="list">
        {detail.activity.map((entry) => {
          const author = nameOf(entry.actorId) ?? entry.actorId;
          const comment = detail.comments[commentedIds.indexOf(entry.id)];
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
      <CommentForm ws={ws} taskKey={detail.task.key} />
    </Section>
  );
}

function CommentForm({ws, taskKey}: {ws: string; taskKey: string}) {
  const t = useTranslations('TaskDetail');
  const add = useAddComment(ws, taskKey);
  const [body, setBody] = useState('');
  const submit = async () => {
    if (body.trim() && (await saved(add.mutateAsync({body})))) setBody('');
  };
  return (
    <VStack gap={2} hAlign="stretch">
      <TextArea
        label={t('commentLabel')}
        isLabelHidden
        placeholder={t('commentPlaceholder')}
        value={body}
        onChange={setBody}
        rows={3}
        status={add.isError ? {type: 'error', message: t('saveFailed')} : undefined}
      />
      <HStack hAlign="end">
        <Button label={t('comment')} variant="primary" size="sm" isLoading={add.isPending} isDisabled={!body.trim()} onClick={submit} />
      </HStack>
    </VStack>
  );
}

function Properties({
  ws,
  detail: {task},
  members,
  nameOf,
  project,
  save,
}: {
  ws: string;
  detail: Detail;
  members: {id: string; name: string}[];
  nameOf: NameOf;
  project?: Project;
  save: Save;
}) {
  const t = useTranslations('TaskDetail');
  const tTasks = useTranslations('Tasks');
  // The key prefix is the project key; its statuses are the choices.
  const statuses = useProject(ws, task.key.slice(0, task.key.lastIndexOf('-'))).data?.statuses ?? [task.status];
  // Failures show in the header; the controls keep reading the saved task.
  const change = (request: UpdateTaskRequest) => void saved(save(request));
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
          <Selector
            label={t('fields.status')}
            isLabelHidden
            variant="ghost"
            options={statuses.map((status) => ({value: status.id, label: status.name}))}
            value={task.status.id}
            onChange={(statusId) => statusId && change({statusId})}
          />
        </MetadataListItem>
        <MetadataListItem label={t('fields.priority')}>
          <Selector
            label={t('fields.priority')}
            isLabelHidden
            variant="ghost"
            options={TaskPriority.options.map((priority) => ({value: priority, label: tTasks(`priority.${priority}`)}))}
            value={task.priority}
            onChange={(priority) => priority && change({priority: TaskPriority.parse(priority)})}
          />
        </MetadataListItem>
        <MetadataListItem label={t('fields.assignee')}>
          <Selector
            label={t('fields.assignee')}
            isLabelHidden
            variant="ghost"
            options={[{value: '', label: tTasks('unassigned')}, ...members.map((m) => ({value: m.id, label: m.name}))]}
            value={task.assigneeId ?? ''}
            onChange={(assigneeId) => change({assigneeId: assigneeId || null})}
          />
        </MetadataListItem>
        <MetadataListItem label={t('fields.creator')}>{person(task.creatorId)}</MetadataListItem>
        <MetadataListItem label={t('fields.project')}>
          <Text type="body">{project?.name ?? t('none')}</Text>
        </MetadataListItem>
        <MetadataListItem label={t('fields.dueDate')}>
          <DateInput
            label={t('fields.dueDate')}
            isLabelHidden
            hasClear
            value={(task.dueDate ?? undefined) as ComponentProps<typeof DateInput>['value']}
            onChange={(dueDate) => change({dueDate: dueDate ?? null})}
          />
        </MetadataListItem>
        <MetadataListItem label={t('fields.labels')}>
          <Labels key={task.labels.join()} labels={task.labels} change={change} />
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

function Labels({labels, change}: {labels: string[]; change: (request: UpdateTaskRequest) => void}) {
  const t = useTranslations('TaskDetail');
  const [text, setText] = useState(labels.join(', '));
  const next = text.split(',').map((label) => label.trim()).filter(Boolean);
  const submit = () => change({labels: next});
  return (
    <VStack gap={1} hAlign="start">
      <TextInput label={t('fields.labels')} isLabelHidden placeholder={t('labelsPlaceholder')} value={text} onChange={setText} onEnter={submit} />
      {next.join() !== labels.join() && <Button label={t('save')} variant="secondary" size="sm" onClick={submit} />}
    </VStack>
  );
}
