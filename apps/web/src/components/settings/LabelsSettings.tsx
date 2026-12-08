'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {
  CreateLabelRequest,
  LabelColor,
  MEMBER_MANAGERS,
  UpdateLabelRequest,
  type WorkspaceLabel,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Table} from '@astryxdesign/core/Table';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ApiError} from '@/api/client';
import {useSession} from '@/api/auth';
import {useCreateLabel, useDeleteLabel, useLabels, useUpdateLabel} from '@/api/workspaces';

const isManager = (role: WorkspaceRole | undefined) =>
  role !== undefined && (MEMBER_MANAGERS as readonly string[]).includes(role);

export function labelColorToBadgeVariant(color: LabelColor): 'neutral' | 'info' | 'success' | 'warning' | 'error' {
  return color === 'danger' ? 'error' : color;
}

/** Workspace managed labels: owners and admins add/edit/delete; all members can view them. */
export function LabelsSettings({ws}: {ws: string}) {
  const t = useTranslations('Settings.labels');
  const labels = useLabels(ws);
  const session = useSession().data;
  const myRole = session?.workspaces.find((w) => w.slug === ws)?.role;
  const canManage = isManager(myRole);
  const remove = useDeleteLabel(ws);

  const [isCreating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WorkspaceLabel | null>(null);
  const [deleting, setDeleting] = useState<WorkspaceLabel | null>(null);

  const columns = [
    {
      key: 'name',
      header: t('columns.label'),
      renderCell: (label: WorkspaceLabel) => (
        <Badge label={label.name} variant={labelColorToBadgeVariant(label.color)} />
      ),
    },
    {
      key: 'color',
      header: t('columns.color'),
      renderCell: (label: WorkspaceLabel) => <Text type="body">{t(`colors.${label.color}`)}</Text>,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: t('columns.actions'),
            align: 'end' as const,
            renderCell: (label: WorkspaceLabel) => (
              <HStack gap={2} hAlign="end">
                <Button label={t('edit')} variant="ghost" size="sm" onClick={() => setEditing(label)} />
                <Button label={t('delete')} variant="ghost" size="sm" onClick={() => setDeleting(label)} />
              </HStack>
            ),
          },
        ]
      : []),
  ];

  let list;
  if (labels.isError) list = <Banner status="error" title={t('loadFailed')} />;
  else if (!labels.data)
    list = (
      <Center axis="both" padding={6}>
        <Spinner aria-label={t('loading')} />
      </Center>
    );
  else
    list = (
      <Table
        data={labels.data.labels}
        columns={columns}
        idKey="id"
        emptyState={<EmptyState title={t('empty.title')} description={t('empty.description')} isCompact />}
      />
    );

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="start" gap={4}>
        <StackItem size="fill">
          <VStack gap={1}>
            <Heading level={2}>{t('title')}</Heading>
            <Text type="body" color="secondary">
              {t('description')}
            </Text>
          </VStack>
        </StackItem>
        {canManage && (
          <StackItem style={{flexShrink: 0}}>
            <Button label={t('add')} variant="primary" onClick={() => setCreating(true)} />
          </StackItem>
        )}
      </HStack>
      {!canManage && (
        <Text type="supporting" color="secondary">
          {t('managersOnly')}
        </Text>
      )}
      {remove.isError && <Banner status="error" title={t('errors.deleteFailed')} />}
      {list}
      <LabelFormDialog ws={ws} isOpen={isCreating} onOpenChange={setCreating} />
      {editing && (
        <LabelFormDialog
          key={editing.id}
          ws={ws}
          initial={editing}
          isOpen
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}
      <AlertDialog
        isOpen={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('deleteTitle', {name: deleting?.name ?? ''})}
        description={t('deleteDescription')}
        actionLabel={t('delete')}
        cancelLabel={t('cancel')}
        isActionLoading={remove.isPending}
        onAction={() => deleting && remove.mutate(deleting.id, {onSettled: () => setDeleting(null)})}
      />
    </VStack>
  );
}

function LabelFormDialog({
  ws,
  initial,
  isOpen,
  onOpenChange,
}: {
  ws: string;
  initial?: WorkspaceLabel;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('Settings.labels');
  const create = useCreateLabel(ws);
  const update = useUpdateLabel(ws);
  const [name, setName] = useState(initial?.name ?? '');
  const [color, setColor] = useState<LabelColor>(initial?.color ?? 'neutral');
  const [showErrors, setShowErrors] = useState(false);

  const isEdit = Boolean(initial);
  const parsed = isEdit ? UpdateLabelRequest.safeParse({name, color}) : CreateLabelRequest.safeParse({name, color});
  const activeMutation = isEdit ? update : create;

  const close = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      if (!isEdit) {
        setName('');
        setColor('neutral');
      }
      setShowErrors(false);
      create.reset();
      update.reset();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!parsed.success) return;
    if (initial) {
      update.mutate(
        {labelId: initial.id, body: parsed.data as UpdateLabelRequest},
        {onSuccess: () => close(false)},
      );
    } else {
      create.mutate(parsed.data as CreateLabelRequest, {onSuccess: () => close(false)});
    }
  };

  const errorMessage =
    activeMutation.error instanceof ApiError && activeMutation.error.code === 'label_taken'
      ? t('errors.taken')
      : t('errors.saveFailed');

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} purpose="form" width={460}>
      <DialogHeader title={isEdit ? t('editTitle') : t('addTitle')} onOpenChange={close} />
      <form onSubmit={submit} noValidate>
        <VStack gap={4} padding={4}>
          {activeMutation.isError && <Banner status="error" title={errorMessage} />}
          <TextInput
            label={t('fields.name')}
            isRequired
            hasAutoFocus
            value={name}
            onChange={setName}
            status={showErrors && !parsed.success ? {type: 'error', message: t('errors.name')} : undefined}
          />
          <Selector
            label={t('fields.color')}
            value={color}
            options={LabelColor.options.map((c) => ({value: c, label: t(`colors.${c}`)}))}
            onChange={(value) => value && setColor(LabelColor.parse(value))}
          />
          <HStack gap={2} vAlign="center">
            <Text type="supporting" color="secondary">
              {t('preview')}
            </Text>
            <Badge label={name.trim() || t('previewFallback')} variant={labelColorToBadgeVariant(color)} />
          </HStack>
          <HStack gap={2} hAlign="end">
            <Button label={t('cancel')} variant="ghost" onClick={() => close(false)} />
            <Button
              label={isEdit ? t('save') : t('add')}
              variant="primary"
              type="submit"
              isLoading={activeMutation.isPending}
            />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
