'use client';

import {useState, type FormEvent} from 'react';
import {usePathname, useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {PlusIcon} from '@heroicons/react/24/outline';
import {CreateTaskRequest, TaskPriority, type Project} from '@oxygen-pm/shared';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Icon} from '@astryxdesign/core/Icon';
import {useCreateTask} from '@/api/tasks';
import {useMembers} from '@/api/members';

/** Top-bar "New task": a small dialog; the created task then opens (as the drawer over the current page). */
export function QuickCreateTask({ws, projects}: {ws: string; projects: Project[]}) {
  const t = useTranslations('Shell.quickCreate');
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button label={t('button')} variant="primary" icon={<Icon icon={PlusIcon} size="sm" />} onClick={() => setIsOpen(true)} />
      <Dialog isOpen={isOpen} onOpenChange={setIsOpen} purpose="form" width={480}>
        <DialogHeader title={t('title')} onOpenChange={setIsOpen} />
        {isOpen && <QuickCreateForm ws={ws} projects={projects} onDone={() => setIsOpen(false)} />}
      </Dialog>
    </>
  );
}

function QuickCreateForm({ws, projects, onDone}: {ws: string; projects: Project[]; onDone: () => void}) {
  const t = useTranslations('Shell.quickCreate');
  const tTasks = useTranslations('Tasks');
  const pathname = usePathname();
  const router = useRouter();
  const create = useCreateTask(ws);
  const members = useMembers(ws).data?.members ?? [];
  const open = projects.filter((p) => p.status === 'active' || p.status === 'paused');
  const viewed = open.find((p) => pathname === `/${ws}/projects/${p.key}`);
  const [projectId, setProjectId] = useState<string | null>((viewed ?? open[0])?.id ?? null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<string>('none');
  const [assigneeId, setAssigneeId] = useState<string>('none');
  const [showErrors, setShowErrors] = useState(false);

  const parsed = CreateTaskRequest.safeParse({
    projectId: projectId ?? '',
    title,
    priority,
    assigneeId: assigneeId === 'none' ? null : assigneeId,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!parsed.success || !projectId) return;
    create.mutate(parsed.data, {
      onSuccess: (task) => {
        onDone();
        router.push(`/${ws}/tasks/${task.key}`);
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <VStack gap={4} padding={4}>
        {create.isError && <Banner status="error" title={t('failed')} />}
        <Selector
          label={t('project')}
          isRequired
          options={open.map((p) => ({value: p.id, label: p.name}))}
          value={projectId ?? undefined}
          onChange={setProjectId}
          status={showErrors && !projectId ? {type: 'error', message: t('projectError')} : undefined}
        />
        <TextInput
          label={t('taskTitle')}
          isRequired
          hasAutoFocus
          value={title}
          onChange={setTitle}
          status={showErrors && !title.trim() ? {type: 'error', message: t('titleError')} : undefined}
        />
        <HStack gap={3}>
          <Selector
            label={t('priority')}
            options={[...TaskPriority.options].reverse().map((p) => ({value: p, label: tTasks(`priority.${p}`)}))}
            value={priority}
            onChange={(value) => value && setPriority(value)}
          />
          <Selector
            label={t('assignee')}
            options={[{value: 'none', label: tTasks('unassigned')}, ...members.map((m) => ({value: m.id, label: m.name}))]}
            value={assigneeId}
            onChange={(value) => value && setAssigneeId(value)}
          />
        </HStack>
        <HStack gap={2} hAlign="end">
          <Button label={t('cancel')} variant="ghost" onClick={onDone} />
          <Button label={t('create')} variant="primary" type="submit" isLoading={create.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
