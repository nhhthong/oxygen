'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowDownIcon, ArrowUpIcon, TrashIcon} from '@heroicons/react/24/outline';
import {
  CreateProjectStatusRequest,
  TaskStatusCategory,
  UpdateProjectStatusRequest,
  type TaskStatus,
} from '@oxygen-pm/shared';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {Text} from '@astryxdesign/core/Text';
import {ApiError} from '@/api/client';
import {
  useCreateProjectStatus,
  useDeleteProjectStatus,
  useReorderProjectStatuses,
  useUpdateProjectStatus,
} from '@/api/projects';

/** "Manage statuses": lets workspace Owners and Admins add, rename, recategorize, reorder, and delete project statuses. */
export function ProjectStatusesDialog({
  ws,
  projectKey,
  statuses,
  isOpen,
  onOpenChange,
}: {
  ws: string;
  projectKey: string;
  statuses: TaskStatus[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('Projects.statuses');
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={620}>
      <DialogHeader title={t('dialogTitle')} onOpenChange={onOpenChange} />
      {isOpen && (
        <ProjectStatusesBody
          ws={ws}
          projectKey={projectKey}
          statuses={statuses}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  );
}

function ProjectStatusesBody({
  ws,
  projectKey,
  statuses,
  onClose,
}: {
  ws: string;
  projectKey: string;
  statuses: TaskStatus[];
  onClose: () => void;
}) {
  const t = useTranslations('Projects.statuses');
  const create = useCreateProjectStatus(ws, projectKey);
  const update = useUpdateProjectStatus(ws, projectKey);
  const reorder = useReorderProjectStatuses(ws, projectKey);
  const remove = useDeleteProjectStatus(ws, projectKey);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<TaskStatusCategory>('started');
  const [reassigningId, setReassigningId] = useState<string | null>(null);
  const [replacementId, setReplacementId] = useState('');

  const categoryOptions = TaskStatusCategory.options.map((c) => ({value: c, label: t(`categories.${c}`)}));
  const isBusy = create.isPending || update.isPending || reorder.isPending || remove.isPending;
  const isInUseError = remove.isError && remove.error instanceof ApiError && remove.error.code === 'status_in_use';
  const hasError = create.isError || update.isError || reorder.isError || (remove.isError && !isInUseError);
  const parsedNew = CreateProjectStatusRequest.safeParse({name: newName, category: newCategory});

  const resetErrors = () => {
    create.reset();
    update.reset();
    reorder.reset();
    remove.reset();
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= statuses.length) return;
    resetErrors();
    const ids = statuses.map((s) => s.id);
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorder.mutate({statusIds: ids});
  };

  const addStatus = (e: FormEvent) => {
    e.preventDefault();
    if (!parsedNew.success) return;
    resetErrors();
    create.mutate(parsedNew.data, {onSuccess: () => setNewName('')});
  };

  const deleteStatus = (statusId: string, nextReplacementId?: string) => {
    resetErrors();
    remove.mutate(
      {statusId, replacementStatusId: nextReplacementId},
      {
        onSuccess: () => {
          setReassigningId(null);
          setReplacementId('');
        },
        onError: (err) => {
          if (!nextReplacementId && err instanceof ApiError && err.code === 'status_in_use') {
            const fallback = statuses.find((s) => s.id !== statusId)?.id ?? '';
            setReassigningId(statusId);
            setReplacementId(fallback);
          }
        },
      },
    );
  };

  return (
    <VStack gap={4} padding={4}>
      {hasError && <Banner status="error" title={t('errors.failed')} />}
      <VStack gap={2}>
        {statuses.map((status, idx) => (
          <StatusRow
            key={`${status.id}:${status.name}:${status.category}`}
            status={status}
            categoryOptions={categoryOptions}
            replacementOptions={statuses.filter((s) => s.id !== status.id).map((s) => ({value: s.id, label: s.name}))}
            isFirst={idx === 0}
            isLast={idx === statuses.length - 1}
            canDelete={statuses.length > 1}
            isBusy={isBusy}
            isReassigning={reassigningId === status.id}
            replacementId={replacementId}
            onReplacementChange={setReplacementId}
            onSave={(patch) => {
              resetErrors();
              update.mutate({statusId: status.id, ...patch});
            }}
            onMoveUp={() => move(idx, -1)}
            onMoveDown={() => move(idx, 1)}
            onDelete={() => deleteStatus(status.id)}
            onConfirmReassign={() => replacementId && deleteStatus(status.id, replacementId)}
            onCancelReassign={() => {
              remove.reset();
              setReassigningId(null);
            }}
          />
        ))}
      </VStack>
      <form onSubmit={addStatus} noValidate>
        <VStack gap={2}>
          <Text type="label">{t('addHeading')}</Text>
          <HStack gap={2} vAlign="end">
            <TextInput
              label={t('fields.newName')}
              placeholder={t('fields.newNamePlaceholder')}
              value={newName}
              onChange={setNewName}
            />
            <Selector
              label={t('fields.category')}
              options={categoryOptions}
              value={newCategory}
              onChange={(v) => v && setNewCategory(v as TaskStatusCategory)}
            />
            <Button
              label={t('add')}
              variant="primary"
              type="submit"
              isLoading={create.isPending}
              isDisabled={!parsedNew.success || isBusy}
            />
          </HStack>
        </VStack>
      </form>
      <HStack gap={2} hAlign="end">
        <Button label={t('done')} variant="ghost" onClick={onClose} />
      </HStack>
    </VStack>
  );
}

function StatusRow({
  status,
  categoryOptions,
  replacementOptions,
  isFirst,
  isLast,
  canDelete,
  isBusy,
  isReassigning,
  replacementId,
  onReplacementChange,
  onSave,
  onMoveUp,
  onMoveDown,
  onDelete,
  onConfirmReassign,
  onCancelReassign,
}: {
  status: TaskStatus;
  categoryOptions: {value: TaskStatusCategory; label: string}[];
  replacementOptions: {value: string; label: string}[];
  isFirst: boolean;
  isLast: boolean;
  canDelete: boolean;
  isBusy: boolean;
  isReassigning: boolean;
  replacementId: string;
  onReplacementChange: (id: string) => void;
  onSave: (patch: UpdateProjectStatusRequest) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onConfirmReassign: () => void;
  onCancelReassign: () => void;
}) {
  const t = useTranslations('Projects.statuses');
  const [name, setName] = useState(status.name);
  const [category, setCategory] = useState<TaskStatusCategory>(status.category);
  const trimmed = name.trim();
  const dirty = trimmed !== status.name || category !== status.category;
  const parsed = UpdateProjectStatusRequest.safeParse({
    ...(trimmed !== status.name ? {name: trimmed} : {}),
    ...(category !== status.category ? {category} : {}),
  });

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center">
        <TextInput
          label={t('fields.nameFor', {name: status.name})}
          isLabelHidden
          value={name}
          onChange={setName}
        />
        <Selector
          label={t('fields.categoryFor', {name: status.name})}
          isLabelHidden
          options={categoryOptions}
          value={category}
          onChange={(v) => v && setCategory(v as TaskStatusCategory)}
        />
        <Button
          label={t('moveUp', {name: status.name})}
          variant="ghost"
          size="sm"
          isIconOnly
          icon={<Icon icon={ArrowUpIcon} size="sm" />}
          isDisabled={isFirst || isBusy}
          onClick={onMoveUp}
        />
        <Button
          label={t('moveDown', {name: status.name})}
          variant="ghost"
          size="sm"
          isIconOnly
          icon={<Icon icon={ArrowDownIcon} size="sm" />}
          isDisabled={isLast || isBusy}
          onClick={onMoveDown}
        />
        <Button
          label={t('saveRow', {name: status.name})}
          variant="secondary"
          size="sm"
          isDisabled={!dirty || !parsed.success || isBusy}
          onClick={() => parsed.success && onSave(parsed.data)}>
          {t('save')}
        </Button>
        <Button
          label={t('deleteRow', {name: status.name})}
          variant="ghost"
          size="sm"
          isIconOnly
          icon={<Icon icon={TrashIcon} size="sm" />}
          isDisabled={!canDelete || isBusy}
          onClick={onDelete}
        />
      </HStack>
      {isReassigning && (
        <HStack gap={2} vAlign="end">
          <Selector
            label={t('reassign.prompt', {name: status.name})}
            options={replacementOptions}
            value={replacementId}
            onChange={(v) => v && onReplacementChange(v)}
          />
          <Button
            label={t('reassign.confirm')}
            variant="destructive"
            size="sm"
            isDisabled={!replacementId || isBusy}
            onClick={onConfirmReassign}
          />
          <Button
            label={t('reassign.cancel')}
            variant="ghost"
            size="sm"
            isDisabled={isBusy}
            onClick={onCancelReassign}
          />
        </HStack>
      )}
    </VStack>
  );
}
