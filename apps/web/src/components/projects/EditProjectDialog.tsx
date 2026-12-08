'use client';

import {useState, type ComponentProps, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {TrashIcon} from '@heroicons/react/24/outline';
import {
  ProjectColor,
  ProjectStatus,
  ProjectVisibility,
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
import {Divider} from '@astryxdesign/core/Divider';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {ApiError} from '@/api/client';
import {
  useAddProjectMember,
  useProjectMembers,
  useRemoveProjectMember,
  useUpdateProject,
} from '@/api/projects';

type DateValue = ComponentProps<typeof DateInput>['value'];

/** "Edit project": lets workspace Owners and Admins update metadata, visibility, members, lead, dates, and status. */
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
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={540}>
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
  const tRoles = useTranslations('Settings.members.roles');
  const update = useUpdateProject(ws, project.key);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [visibility, setVisibility] = useState<ProjectVisibility>(project.visibility ?? 'workspace');
  const [color, setColor] = useState<ProjectColor>(project.color);
  const [leadId, setLeadId] = useState<string>(project.leadId ?? 'none');
  const [startDate, setStartDate] = useState<string | null>(project.startDate);
  const [endDate, setEndDate] = useState<string | null>(project.endDate);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [showErrors, setShowErrors] = useState(false);

  const showMembers = visibility === 'private' || project.visibility === 'private';
  const projectMembersQuery = useProjectMembers(ws, project.key, showMembers);
  const addMember = useAddProjectMember(ws, project.key);
  const removeMember = useRemoveProjectMember(ws, project.key);

  const currentMembers = projectMembersQuery.data?.members ?? [];
  const currentMemberIds = new Set(currentMembers.map((m) => m.userId));
  const availableMembers = members.filter((m) => !currentMemberIds.has(m.id));

  const parsed = UpdateProjectRequest.safeParse({
    name,
    description,
    status,
    visibility,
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

  const handleAddMember = () => {
    if (!selectedMemberId) return;
    addMember.mutate(
      {userId: selectedMemberId},
      {onSuccess: () => setSelectedMemberId('')},
    );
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
        <HStack gap={3}>
          <Selector
            label={t('fields.visibility')}
            options={ProjectVisibility.options.map((v) => ({value: v, label: tProjects(`visibility.${v}`)}))}
            value={visibility}
            onChange={(value) => value && setVisibility(value as ProjectVisibility)}
          />
          <Selector
            label={t('fields.lead')}
            options={[{value: 'none', label: tProjects('noLead')}, ...members.map((m) => ({value: m.id, label: m.name}))]}
            value={leadId}
            onChange={(value) => value && setLeadId(value)}
          />
        </HStack>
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

        {showMembers && (
          <>
            <Divider />
            <VStack gap={3}>
              <VStack gap={1}>
                <Text type="label">{t('members.heading')}</Text>
                <Text type="supporting" color="secondary">
                  {t('members.description')}
                </Text>
              </VStack>
              {projectMembersQuery.isError && <Banner status="error" title={t('members.loadFailed')} />}
              {(addMember.isError || removeMember.isError) && (
                <Banner status="error" title={t('members.updateFailed')} />
              )}
              {availableMembers.length > 0 ? (
                <HStack gap={2} vAlign="end">
                  <Selector
                    label={t('members.selectLabel')}
                    placeholder={t('members.selectPlaceholder')}
                    options={availableMembers.map((m) => ({
                      value: m.id,
                      label: `${m.name} (${m.email})`,
                    }))}
                    value={selectedMemberId || undefined}
                    onChange={(value) => setSelectedMemberId(value ?? '')}
                  />
                  <Button
                    label={t('members.add')}
                    variant="secondary"
                    type="button"
                    isDisabled={!selectedMemberId}
                    isLoading={addMember.isPending}
                    onClick={handleAddMember}
                  />
                </HStack>
              ) : (
                <Text type="supporting" color="secondary">
                  {t('members.allAdded')}
                </Text>
              )}
              {currentMembers.length === 0 ? (
                <Text type="supporting" color="secondary">
                  {t('members.empty')}
                </Text>
              ) : (
                <VStack gap={2}>
                  {currentMembers.map((member) => (
                    <HStack key={member.userId} gap={2} hAlign="between" vAlign="center">
                      <HStack gap={2} vAlign="center">
                        <Text type="body">{member.name}</Text>
                        <Badge label={tRoles(member.workspaceRole)} />
                      </HStack>
                      <Button
                        label={t('members.remove', {name: member.name})}
                        variant="ghost"
                        type="button"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        isLoading={removeMember.isPending && removeMember.variables === member.userId}
                        onClick={() => removeMember.mutate(member.userId)}
                      />
                    </HStack>
                  ))}
                </VStack>
              )}
            </VStack>
          </>
        )}

        <HStack gap={2} hAlign="end">
          <Button label={t('cancel')} variant="ghost" onClick={onClose} />
          <Button label={t('save')} variant="primary" type="submit" isLoading={update.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
