'use client';

import {useState, type ComponentProps, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {
  ProjectColor,
  ProjectStatus,
  UpdateProjectRequest,
  type ProjectSummary,
  type WorkspaceMember,
} from '@oxygen-pm/shared';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Selector} from '@astryxdesign/core/Selector';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {ApiError} from '@/api/client';
import {useUpdateProject} from '@/api/projects';

type DateValue = ComponentProps<typeof DateInput>['value'];

/** "Edit project": lets workspace Owners and Admins update metadata, lead, dates, and status (including archive). */
export function EditProjectDialog({
  ws,
  project,
  members,
  isOpen,
  onOpenChange,
}: {
  ws: string;
  project: ProjectSummary;
  members: WorkspaceMember[];
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('Projects.edit');
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={520}>
      <DialogHeader title={t('dialogTitle')} onOpenChange={onOpenChange} />
      {isOpen && (
        <EditProjectForm ws={ws} project={project} members={members} onClose={() => onOpenChange(false)} />
      )}
    </Dialog>
  );
}

function EditProjectForm({
  ws,
  project,
  members,
  onClose,
}: {
  ws: string;
  project: ProjectSummary;
  members: WorkspaceMember[];
  onClose: () => void;
}) {
  const t = useTranslations('Projects.edit');
  const tProjects = useTranslations('Projects');
  const update = useUpdateProject(ws, project.key);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [color, setColor] = useState<ProjectColor>(project.color);
  const [leadId, setLeadId] = useState<string>(project.leadId ?? 'none');
  const [startDate, setStartDate] = useState<string | null>(project.startDate);
  const [endDate, setEndDate] = useState<string | null>(project.endDate);
  const [showErrors, setShowErrors] = useState(false);

  const parsed = UpdateProjectRequest.safeParse({
    name,
    description,
    status,
    color,
    leadId: leadId === 'none' ? null : leadId,
    startDate,
    endDate,
  });
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]));
  const errorTitle =
    update.error instanceof ApiError && update.error.code === 'invalid_lead'
      ? t('errors.invalidLead')
      : t('errors.failed');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!parsed.success) return;
    update.mutate(parsed.data, {onSuccess: () => onClose()});
  };

  return (
    <form onSubmit={submit} noValidate>
      <VStack gap={4} padding={4}>
        {update.isError && <Banner status="error" title={errorTitle} />}
        <TextInput
          label={t('fields.name')}
          isRequired
          hasAutoFocus
          value={name}
          onChange={setName}
          status={showErrors && invalid.has('name') ? {type: 'error', message: t('errors.name')} : undefined}
        />
        <TextArea
          label={t('fields.description')}
          isOptional
          value={description}
          onChange={setDescription}
          rows={3}
          status={showErrors && invalid.has('description') ? {type: 'error', message: t('errors.failed')} : undefined}
        />
        <HStack gap={3}>
          <Selector
            label={t('fields.status')}
            options={ProjectStatus.options.map((s) => ({value: s, label: tProjects(`status.${s}`)}))}
            value={status}
            onChange={(value) => value && setStatus(value as ProjectStatus)}
          />
          <Selector
            label={t('fields.color')}
            options={ProjectColor.options.map((c) => ({value: c, label: t(`colors.${c}`)}))}
            value={color}
            onChange={(value) => value && setColor(value as ProjectColor)}
          />
        </HStack>
        <Selector
          label={t('fields.lead')}
          options={[{value: 'none', label: tProjects('noLead')}, ...members.map((m) => ({value: m.id, label: m.name}))]}
          value={leadId}
          onChange={(value) => value && setLeadId(value)}
        />
        <HStack gap={3}>
          <DateInput
            label={t('fields.startDate')}
            isOptional
            hasClear
            value={(startDate ?? undefined) as DateValue}
            onChange={(value) => setStartDate(value ?? null)}
          />
          <DateInput
            label={t('fields.endDate')}
            isOptional
            hasClear
            value={(endDate ?? undefined) as DateValue}
            onChange={(value) => setEndDate(value ?? null)}
            status={showErrors && invalid.has('endDate') ? {type: 'error', message: t('errors.failed')} : undefined}
          />
        </HStack>
        <HStack gap={2} hAlign="end">
          <Button label={t('cancel')} variant="ghost" onClick={onClose} />
          <Button label={t('save')} variant="primary" type="submit" isLoading={update.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
