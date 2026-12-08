'use client';

import {useState, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowDownIcon, ArrowUpIcon} from '@heroicons/react/24/outline';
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
import {
  useCreateProjectStatus,
  useReorderProjectStatuses,
  useUpdateProjectStatus,
} from '@/api/projects';

/** "Manage statuses": lets workspace Owners and Admins add, rename, recategorize, and reorder project statuses. */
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
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={580}>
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
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<TaskStatusCategory>('started');

  const categoryOptions = TaskStatusCategory.options.map((c) => ({value: c, label: t(`categories.${c}`)}));
  const isBusy = create.isPending || update.isPending || reorder.isPending;
  const hasError = create.isError || update.isError || reorder.isError;
  const parsedNew = CreateProjectStatusRequest.safeParse({name: newName, category: newCategory});

  const resetErrors = () => {
    create.reset();
    update.reset();
    reorder.reset();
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

  return (
    <VStack gap={4} padding={4}>
      {hasError && <Banner status="error" title={t('errors.failed')} />}
      <VStack gap={2}>
        {statuses.map((status, idx) => (
          <StatusRow
            key={`${status.id}:${status.name}:${status.category}`}
            status={status}
            categoryOptions={categoryOptions}
            isFirst={idx === 0}
            isLast={idx === statuses.length - 1}
            isBusy={isBusy}
            onSave={(patch) => {
              resetErrors();
              update.mutate({statusId: status.id, ...patch});
            }}
            onMoveUp={() => move(idx, -1)}
            onMoveDown={() => move(idx, 1)}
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
  isFirst,
  isLast,
  isBusy,
  onSave,
  onMoveUp,
  onMoveDown,
}: {
  status: TaskStatus;
  categoryOptions: {value: TaskStatusCategory; label: string}[];
  isFirst: boolean;
  isLast: boolean;
  isBusy: boolean;
  onSave: (patch: UpdateProjectStatusRequest) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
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
    </HStack>
  );
}
