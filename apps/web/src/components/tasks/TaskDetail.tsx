'use client';

import {useState, type ComponentProps} from 'react';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {QuestionMarkCircleIcon} from '@heroicons/react/24/outline';
import {
  canDeleteAttachment,
  canDeleteTask,
  canManageComment,
  TaskDependencyType,
  TaskPriority,
  type Project,
  type TaskComment,
  type TaskDependencyItem,
  type TaskDetail as Detail,
  type UpdateTaskRequest,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HStack, Layout, LayoutContent, LayoutHeader, LayoutPanel, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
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
import {useCycles} from '@/api/cycles';
import {useProject} from '@/api/projects';
import {
  useAddComment,
  useAddDependency,
  useCreateTask,
  useDeleteAttachment,
  useDeleteComment,
  useDeleteDependency,
  useDeleteTask,
  useTask,
  useUnwatchTask,
  useUpdateComment,
  useUpdateTask,
  useUploadAttachment,
  useWatchTask,
} from '@/api/tasks';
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
  const viewer = session && role ? {id: session.user.id, role} : null;
  const canDelete = Boolean(viewer && canDeleteTask(viewer.role, viewer.id, task.creatorId));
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
        <HStack gap={2} vAlign="center">
          <Text type="supporting" color="secondary">
            {task.key}
          </Text>
          {task.parentId && <Badge label={t('subtaskIndicator')} variant="neutral" />}
          {(task.blockedByCount ?? 0) > 0 && <Badge label={t('blockedBadge')} variant="warning" />}
        </HStack>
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
      viewer={viewer}
      save={save}
    />
  );
  const sections = (
    <>
      <Description key={task.id} description={task.description} save={save} />
      {!task.parentId && (
        <>
          <Divider />
          <Subtasks ws={ws} detail={detail.data} viewer={viewer} />
        </>
      )}
      <Divider />
      <Dependencies ws={ws} detail={detail.data} viewer={viewer} />
      <Divider />
      <Attachments ws={ws} detail={detail.data} viewer={viewer} />
      <Divider />
      <Activity ws={ws} detail={detail.data} nameOf={nameOf} viewer={viewer} />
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

type Viewer = {id: string; role: WorkspaceRole} | null;

function Subtasks({ws, detail, viewer}: {ws: string; detail: Detail; viewer: Viewer}) {
  const t = useTranslations('TaskDetail');
  const {task} = detail;
  const subtasks = detail.subtasks ?? [];
  const projectKey = task.key.slice(0, task.key.lastIndexOf('-'));
  const statuses = useProject(ws, projectKey).data?.statuses ?? [];
  const doneStatus = statuses.find((s) => s.category === 'done');
  const openStatus =
    statuses.find((s) => s.category === 'unstarted') ??
    statuses.find((s) => s.category !== 'done' && s.category !== 'canceled') ??
    statuses[0];
  const create = useCreateTask(ws);
  const update = useUpdateTask(ws);
  const [title, setTitle] = useState('');
  const canWrite = Boolean(viewer && viewer.role !== 'guest');
  const totalCount = task.subtaskCount ?? subtasks.length;
  const doneCount = task.subtaskDoneCount ?? subtasks.filter((s) => s.status.category === 'done').length;

  const submit = async () => {
    const trimmed = title.trim();
    if (!trimmed || !canWrite) return;
    if (await saved(create.mutateAsync({projectId: task.projectId, parentId: task.id, title: trimmed}))) {
      setTitle('');
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} vAlign="center">
        <Heading level={2}>{t('subtasks')}</Heading>
        <Badge
          label={t('subtaskProgress', {done: doneCount, total: totalCount})}
          variant={totalCount > 0 && doneCount === totalCount ? 'success' : 'neutral'}
        />
      </HStack>
      {update.isError && <Banner status="error" title={t('subtaskToggleFailed')} />}
      {subtasks.length === 0 ? (
        <Text type="body" color="secondary">
          {t('subtaskEmpty')}
        </Text>
      ) : (
        <VStack gap={2} role="list" aria-label={t('subtasks')}>
          {subtasks.map((subtask) => {
            const isDone = subtask.status.category === 'done';
            return (
              <HStack key={subtask.id} gap={2} vAlign="center" hAlign="between" role="listitem">
                <HStack gap={2} vAlign="center">
                  {canWrite && doneStatus && openStatus && (
                    <CheckboxInput
                      label={t('toggleSubtask', {key: subtask.key})}
                      isLabelHidden
                      size="sm"
                      value={isDone}
                      isDisabled={update.isPending}
                      onChange={(checked) => {
                        const nextStatus = checked ? doneStatus : openStatus;
                        if (nextStatus) update.mutate({key: subtask.key, statusId: nextStatus.id});
                      }}
                    />
                  )}
                  <Text type="supporting" color="secondary">
                    {subtask.key}
                  </Text>
                  <Link href={`/${ws}/tasks/${subtask.key}`}>{subtask.title}</Link>
                </HStack>
                <Badge label={subtask.status.name} variant={isDone ? 'success' : 'neutral'} />
              </HStack>
            );
          })}
        </VStack>
      )}
      {canWrite && (
        <VStack gap={2}>
          <HStack gap={2} vAlign="center">
            <StackItem size="fill">
              <TextInput
                label={t('subtaskTitleLabel')}
                isLabelHidden
                placeholder={t('subtaskTitlePlaceholder')}
                value={title}
                onChange={setTitle}
                onEnter={submit}
              />
            </StackItem>
            <Button
              label={t('addSubtask')}
              variant="secondary"
              size="sm"
              isLoading={create.isPending}
              isDisabled={!title.trim()}
              onClick={submit}
            />
          </HStack>
          {create.isError && <Banner status="error" title={t('subtaskCreateFailed')} />}
        </VStack>
      )}
    </VStack>
  );
}

function Dependencies({ws, detail, viewer}: {ws: string; detail: Detail; viewer: Viewer}) {
  const t = useTranslations('TaskDetail');
  const {task, dependencies} = detail;
  const add = useAddDependency(ws, task.key);
  const remove = useDeleteDependency(ws, task.key);
  const [depType, setDepType] = useState<TaskDependencyType>('blocks');
  const [targetKey, setTargetKey] = useState('');
  const canWrite = Boolean(viewer && viewer.role !== 'guest');

  const groups: {type: TaskDependencyType; items: TaskDependencyItem[]}[] = [
    {type: 'blocked_by', items: dependencies.blockedBy},
    {type: 'blocks', items: dependencies.blocks},
    {type: 'relates_to', items: dependencies.relatesTo},
  ];
  const hasAny = groups.some((g) => g.items.length > 0);

  const addErrorMessage = (() => {
    if (!add.isError) return null;
    if (add.error instanceof ApiError) {
      if (add.error.code === 'dependency_cycle') return t('dependencyCycleError');
      if (add.error.code === 'task_not_found') return t('dependencyNotFoundError');
      if (add.error.code === 'invalid_request') return t('dependencyInvalidError');
    }
    return t('dependencyAddFailed');
  })();

  const submit = async () => {
    const trimmed = targetKey.trim().toUpperCase();
    if (!trimmed || !canWrite) return;
    if (await saved(add.mutateAsync({targetKey: trimmed, type: depType}))) {
      setTargetKey('');
    }
  };

  return (
    <Section title={t('dependencies')}>
      {remove.isError && <Banner status="error" title={t('dependencyRemoveFailed')} />}
      {!hasAny ? (
        <Text type="body" color="secondary">
          {t('dependenciesEmpty')}
        </Text>
      ) : (
        <VStack gap={3} role="list" aria-label={t('dependencies')}>
          {groups
            .filter((g) => g.items.length > 0)
            .map((group) => (
              <VStack key={group.type} gap={2}>
                <Text type="supporting" color="secondary" weight="semibold">
                  {t(`dependencyType.${group.type}`)}
                </Text>
                {group.items.map((item) => {
                  const isDone = item.status.category === 'done';
                  return (
                    <HStack key={item.id} gap={2} vAlign="center" hAlign="between" role="listitem">
                      <HStack gap={2} vAlign="center">
                        <Text type="supporting" color="secondary">
                          {item.key}
                        </Text>
                        <Link href={`/${ws}/tasks/${item.key}`}>{item.title}</Link>
                      </HStack>
                      <HStack gap={2} vAlign="center">
                        <Badge label={item.status.name} variant={isDone ? 'success' : 'neutral'} />
                        {canWrite && (
                          <Button
                            label={t('removeDependency')}
                            variant="ghost"
                            size="sm"
                            isLoading={remove.isPending && remove.variables === item.id}
                            isDisabled={remove.isPending}
                            onClick={() => remove.mutate(item.id)}
                          />
                        )}
                      </HStack>
                    </HStack>
                  );
                })}
              </VStack>
            ))}
        </VStack>
      )}
      {canWrite && (
        <VStack gap={2}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Selector
              label={t('dependencyTypeLabel')}
              isLabelHidden
              options={TaskDependencyType.options.map((value) => ({
                value,
                label: t(`dependencyType.${value}`),
              }))}
              value={depType}
              onChange={(next) => {
                if (next) setDepType(TaskDependencyType.parse(next));
              }}
            />
            <StackItem size="fill">
              <TextInput
                label={t('dependencyTargetLabel')}
                isLabelHidden
                placeholder={t('dependencyTargetPlaceholder')}
                value={targetKey}
                onChange={(val) => {
                  if (add.isError) add.reset();
                  setTargetKey(val);
                }}
                onEnter={submit}
              />
            </StackItem>
            <Button
              label={t('addDependency')}
              variant="secondary"
              size="sm"
              isLoading={add.isPending}
              isDisabled={!targetKey.trim()}
              onClick={submit}
            />
          </HStack>
          {addErrorMessage && <Banner status="error" title={addErrorMessage} />}
        </VStack>
      )}
    </Section>
  );
}

function Attachments({ws, detail, viewer}: {ws: string; detail: Detail; viewer: Viewer}) {
  const t = useTranslations('TaskDetail');
  const upload = useUploadAttachment(ws, detail.task.key);
  const remove = useDeleteAttachment(ws, detail.task.key);
  const send = async (next: File | File[] | null) => {
    for (const file of next === null ? [] : Array.isArray(next) ? next : [next]) {
      if (!(await saved(upload.mutateAsync(file)))) return;
    }
  };
  return (
    <Section title={t('attachments')}>
      {remove.isError && <Banner status="error" title={t('attachmentDeleteFailed')} />}
      {(detail.attachments ?? []).map((attachment) => (
        <HStack key={attachment.id} gap={2} vAlign="center" hAlign="between">
          {/* A plain anchor: the Next router must not handle a file download. */}
          <Link as="a" href={attachment.downloadUrl} download={attachment.filename}>
            {attachment.filename}
          </Link>
          {viewer && canDeleteAttachment(viewer.role, viewer.id, attachment.uploaderId) && (
            <Button
              label={t('removeAttachment')}
              variant="ghost"
              size="sm"
              isLoading={remove.isPending && remove.variables === attachment.id}
              isDisabled={remove.isPending}
              onClick={() => remove.mutate(attachment.id)}
            />
          )}
        </HStack>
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

/** Pairs each remaining comment with its `commented` activity entry by author and closest timestamp. */
function pairCommentsWithActivity(detail: Detail): Map<string, TaskComment> {
  const byActivityId = new Map<string, TaskComment>();
  const commentedEntries = detail.activity.filter((entry) => entry.type === 'commented');
  const used = new Set<string>();
  for (const comment of detail.comments) {
    const commentTime = Date.parse(comment.createdAt);
    let best: (typeof commentedEntries)[number] | undefined;
    let bestDiff = Number.POSITIVE_INFINITY;
    for (const entry of commentedEntries) {
      if (used.has(entry.id) || entry.actorId !== comment.authorId) continue;
      const diff = Math.abs(Date.parse(entry.createdAt) - commentTime);
      if (diff < bestDiff) {
        best = entry;
        bestDiff = diff;
      }
    }
    if (best) {
      used.add(best.id);
      byActivityId.set(best.id, comment);
    }
  }
  return byActivityId;
}

function Activity({ws, detail, nameOf, viewer}: {ws: string; detail: Detail; nameOf: NameOf; viewer: Viewer}) {
  const t = useTranslations('TaskDetail');
  const commentByActivityId = pairCommentsWithActivity(detail);
  return (
    <Section title={t('activity')}>
      <VStack gap={5} role="list">
        {detail.activity.map((entry) => {
          const author = nameOf(entry.actorId) ?? entry.actorId;
          const comment = commentByActivityId.get(entry.id);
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
                    {comment?.updatedAt && (
                      <Text type="supporting" color="secondary">
                        ({t('commentEdited')})
                      </Text>
                    )}
                    <StackItem size="fill" />
                    <Timestamp value={entry.createdAt} format="relative" type="supporting" color="secondary" />
                  </HStack>
                  {comment && (
                    <CommentCard
                      ws={ws}
                      taskKey={detail.task.key}
                      comment={comment}
                      canManage={Boolean(viewer && canManageComment(viewer.role, viewer.id, comment.authorId))}
                    />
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

function CommentCard({
  ws,
  taskKey,
  comment,
  canManage,
}: {
  ws: string;
  taskKey: string;
  comment: TaskComment;
  canManage: boolean;
}) {
  const t = useTranslations('TaskDetail');
  const update = useUpdateComment(ws, taskKey);
  const remove = useDeleteComment(ws, taskKey);
  const [draft, setDraft] = useState<string | null>(null);
  const submit = async () => {
    const next = draft?.trim();
    if (!next) return;
    if (next === comment.body) {
      setDraft(null);
      return;
    }
    if (await saved(update.mutateAsync({commentId: comment.id, body: next}))) {
      setDraft(null);
    }
  };
  return (
    <Card variant="muted" padding={3}>
      {draft === null ? (
        <VStack gap={2}>
          <Text type="body">{comment.body}</Text>
          {remove.isError && <Banner status="error" title={t('commentDeleteFailed')} />}
          {canManage && (
            <HStack gap={1} hAlign="end">
              <Button
                label={t('editComment')}
                variant="ghost"
                size="sm"
                isDisabled={remove.isPending}
                onClick={() => {
                  update.reset();
                  setDraft(comment.body);
                }}
              />
              <Button
                label={t('removeComment')}
                variant="ghost"
                size="sm"
                isLoading={remove.isPending}
                onClick={() => remove.mutate(comment.id)}
              />
            </HStack>
          )}
        </VStack>
      ) : (
        <VStack gap={2}>
          <TextArea
            label={t('commentEditLabel')}
            isLabelHidden
            value={draft}
            onChange={setDraft}
            rows={3}
            hasAutoFocus
            status={update.isError ? {type: 'error', message: t('commentUpdateFailed')} : undefined}
          />
          <HStack gap={2} hAlign="end">
            <Button
              label={t('cancel')}
              variant="ghost"
              size="sm"
              isDisabled={update.isPending}
              onClick={() => {
                update.reset();
                setDraft(null);
              }}
            />
            <Button
              label={t('save')}
              variant="primary"
              size="sm"
              isLoading={update.isPending}
              isDisabled={!draft.trim()}
              onClick={submit}
            />
          </HStack>
        </VStack>
      )}
    </Card>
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
  detail,
  members,
  nameOf,
  project,
  viewer,
  save,
}: {
  ws: string;
  detail: Detail;
  members: {id: string; name: string}[];
  nameOf: NameOf;
  project?: Project;
  viewer: Viewer;
  save: Save;
}) {
  const {task} = detail;
  const t = useTranslations('TaskDetail');
  const tTasks = useTranslations('Tasks');
  // The key prefix is the project key; its statuses and cycles are the choices.
  const projectKey = task.key.slice(0, task.key.lastIndexOf('-'));
  const statuses = useProject(ws, projectKey).data?.statuses ?? [task.status];
  const cycles = useCycles(ws, projectKey).data?.cycles ?? [];
  // Failures show in the header; the controls keep reading the saved task.
  const change = (request: UpdateTaskRequest) => void saved(save(request));
  const canEdit = Boolean(viewer && viewer.role !== 'guest');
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
        <MetadataListItem label={t('fields.cycle')}>
          <Selector
            label={t('fields.cycle')}
            isLabelHidden
            variant="ghost"
            isDisabled={!canEdit}
            options={[{value: '', label: t('noCycle')}, ...cycles.map((c) => ({value: c.id, label: c.name}))]}
            value={task.cycleId ?? ''}
            onChange={(cycleId) => change({cycleId: cycleId || null})}
          />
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
        <MetadataListItem label={t('fields.estimate')}>
          <Estimate key={task.estimate ?? 'none'} estimate={task.estimate ?? null} isDisabled={!canEdit} change={change} />
        </MetadataListItem>
        <MetadataListItem label={t('fields.labels')}>
          <Labels key={task.labels.join()} labels={task.labels} change={change} />
        </MetadataListItem>
        <MetadataListItem label={t('fields.watchers')}>
          <WatchControl ws={ws} taskKey={task.key} watcherIds={detail.watcherIds} viewerId={viewer?.id ?? null} />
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

function Estimate({
  estimate,
  isDisabled,
  change,
}: {
  estimate: number | null;
  isDisabled: boolean;
  change: (request: UpdateTaskRequest) => void;
}) {
  const t = useTranslations('TaskDetail');
  const [text, setText] = useState(estimate === null ? '' : String(estimate));
  const trimmed = text.trim();
  const isEmpty = trimmed === '';
  const isWhole = /^\d+$/.test(trimmed);
  const parsed = isEmpty ? null : isWhole ? Number(trimmed) : Number.NaN;
  const isValid = parsed === null || (Number.isInteger(parsed) && parsed >= 0 && parsed <= 1000);
  const isDirty = isValid && parsed !== estimate;
  const submit = () => {
    if (!isDisabled && isDirty) change({estimate: parsed});
  };
  return (
    <VStack gap={1} hAlign="start">
      <TextInput
        label={t('fields.estimate')}
        isLabelHidden
        inputMode="numeric"
        placeholder={t('estimatePlaceholder')}
        value={text}
        isDisabled={isDisabled}
        status={!isValid ? {type: 'error', message: t('estimateInvalid')} : undefined}
        onChange={setText}
        onEnter={submit}
      />
      {!isDisabled && isDirty && <Button label={t('save')} variant="secondary" size="sm" onClick={submit} />}
    </VStack>
  );
}

function WatchControl({
  ws,
  taskKey,
  watcherIds,
  viewerId,
}: {
  ws: string;
  taskKey: string;
  watcherIds: string[];
  viewerId: string | null;
}) {
  const t = useTranslations('TaskDetail');
  const watch = useWatchTask(ws, taskKey);
  const unwatch = useUnwatchTask(ws, taskKey);
  const isWatching = Boolean(viewerId && watcherIds.includes(viewerId));
  const isPending = watch.isPending || unwatch.isPending;
  const toggle = () => {
    if (isWatching) unwatch.mutate();
    else watch.mutate();
  };
  return (
    <VStack gap={1} hAlign="start">
      <HStack gap={2} vAlign="center">
        <Button
          label={isWatching ? t('watching') : t('watch')}
          variant={isWatching ? 'primary' : 'secondary'}
          size="sm"
          isLoading={isPending}
          isDisabled={!viewerId}
          onClick={toggle}
        />
        <Badge label={String(watcherIds.length)} />
      </HStack>
      {(watch.isError || unwatch.isError) && <Banner status="error" title={t('watchFailed')} />}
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
