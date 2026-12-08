'use client';

import {useState, type ComponentProps, type FormEvent} from 'react';
import {useTranslations} from 'next-intl';
import {CalendarDaysIcon, ChartBarIcon, CheckCircleIcon, PlusIcon, TrashIcon} from '@heroicons/react/24/outline';
import {
  CreateCycleRequest,
  CycleStatus,
  WORKSPACE_WRITERS,
  type Cycle,
} from '@oxygen-pm/shared';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {DateInput} from '@astryxdesign/core/DateInput';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Divider} from '@astryxdesign/core/Divider';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useSession} from '@/api/auth';
import {
  useCompleteCycle,
  useCreateCycle,
  useCycles,
  useDeleteCycle,
  useUpdateCycle,
} from '@/api/cycles';
import {CycleAnalytics} from './CycleAnalytics';

type DateValue = ComponentProps<typeof DateInput>['value'];

function toDateOnly(iso: string): string {
  return iso.slice(0, 10);
}

function todayDateOnly(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function statusBadgeVariant(status: CycleStatus): ComponentProps<typeof Badge>['variant'] {
  if (status === 'active') return 'info';
  if (status === 'completed') return 'success';
  return 'neutral';
}

export function CyclesView({ws, projectKey}: {ws: string; projectKey: string}) {
  const t = useTranslations('Cycles');
  const cyclesQuery = useCycles(ws, projectKey);
  const updateCycle = useUpdateCycle(ws, projectKey);
  const deleteCycle = useDeleteCycle(ws, projectKey);
  const myRole = useSession().data?.workspaces.find((w) => w.slug === ws)?.role;
  const canWrite = myRole !== undefined && (WORKSPACE_WRITERS as readonly string[]).includes(myRole);

  const [newOpen, setNewOpen] = useState(false);
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const [completingCycle, setCompletingCycle] = useState<Cycle | null>(null);
  const [deletingCycle, setDeletingCycle] = useState<Cycle | null>(null);
  const [rolloverBanner, setRolloverBanner] = useState<{name: string; count: number} | null>(null);

  if (cyclesQuery.isError) {
    return (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  }
  if (!cyclesQuery.data) {
    return (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  }

  const cycles = cyclesQuery.data.cycles;
  const selectedCycle =
    cycles.find((c) => c.id === selectedCycleId) ?? cycles.find((c) => c.status === 'active') ?? cycles[0] ?? null;

  return (
    <VStack gap={4} padding={6}>
      <HStack gap={3} vAlign="center" hAlign="between" wrap="wrap">
        <VStack gap={1}>
          <Heading level={2}>{t('title')}</Heading>
          <Text type="supporting" color="secondary">
            {t('subtitle')}
          </Text>
        </VStack>
        {canWrite && (
          <Button
            label={t('newButton')}
            variant="primary"
            icon={<Icon icon={PlusIcon} size="sm" />}
            onClick={() => setNewOpen(true)}
          />
        )}
      </HStack>

      {rolloverBanner && (
        <Banner
          status="success"
          title={t('complete.success', {name: rolloverBanner.name, count: rolloverBanner.count})}
        />
      )}
      {(updateCycle.isError || deleteCycle.isError) && (
        <Banner status="error" title={t('actionFailed')} />
      )}

      {cycles.length === 0 ? (
        <Center axis="horizontal" padding={6}>
          <EmptyState
            headingLevel={3}
            icon={<Icon icon={CalendarDaysIcon} size="lg" />}
            title={t('emptyTitle')}
            description={t('emptyBody')}
            actions={
              canWrite ? (
                <Button
                  label={t('newButton')}
                  variant="primary"
                  icon={<Icon icon={PlusIcon} size="sm" />}
                  onClick={() => setNewOpen(true)}
                />
              ) : undefined
            }
          />
        </Center>
      ) : (
        <VStack gap={0} role="list" aria-label={t('title')}>
          {cycles.map((cycle, index) => (
            <VStack key={cycle.id} gap={0} role="listitem">
              {index > 0 && <Divider />}
              <HStack gap={4} padding={4} vAlign="center" hAlign="between" wrap="wrap">
                <StackItem size="fill">
                  <VStack gap={2}>
                    <HStack gap={2} vAlign="center" wrap="wrap">
                      <Heading level={3}>{cycle.name}</Heading>
                      <Badge label={t(`status.${cycle.status}`)} variant={statusBadgeVariant(cycle.status)} />
                      <Text type="supporting" color="secondary">
                        {t('dateRange', {
                          start: toDateOnly(cycle.startDate),
                          end: toDateOnly(cycle.endDate),
                        })}
                      </Text>
                    </HStack>
                    {cycle.description && (
                      <Text type="body" color="secondary">
                        {cycle.description}
                      </Text>
                    )}
                    <HStack gap={3} vAlign="center" wrap="wrap">
                      <VStack width={220}>
                        <ProgressBar
                          label={t('progressLabel', {name: cycle.name})}
                          isLabelHidden
                          value={cycle.doneTaskCount}
                          max={Math.max(cycle.taskCount, 1)}
                          variant={cycle.status === 'completed' ? 'success' : 'accent'}
                        />
                      </VStack>
                      <Text type="supporting" color="secondary">
                        {t('progressTasks', {done: cycle.doneTaskCount, total: cycle.taskCount})}
                      </Text>
                      {cycle.totalEstimate > 0 && (
                        <Text type="supporting" color="secondary">
                          {t('progressEstimate', {done: cycle.doneEstimate, total: cycle.totalEstimate})}
                        </Text>
                      )}
                    </HStack>
                  </VStack>
                </StackItem>

                <HStack gap={2} vAlign="center">
                  <Button
                    label={selectedCycle?.id === cycle.id ? t('analyticsSelected') : t('analyticsButton')}
                    variant={selectedCycle?.id === cycle.id ? 'primary' : 'secondary'}
                    size="sm"
                    icon={<Icon icon={ChartBarIcon} size="sm" />}
                    onClick={() => setSelectedCycleId(cycle.id)}
                  />
                  {canWrite && (
                    <>
                      {cycle.status === 'upcoming' && (
                        <Button
                          label={t('startButton')}
                          variant="secondary"
                          size="sm"
                          isLoading={updateCycle.isPending}
                          onClick={() => updateCycle.mutate({cycleId: cycle.id, status: 'active'})}
                        />
                      )}
                      {cycle.status !== 'completed' && (
                        <Button
                          label={t('complete.button')}
                          variant="secondary"
                          size="sm"
                          icon={<Icon icon={CheckCircleIcon} size="sm" />}
                          onClick={() => {
                            setRolloverBanner(null);
                            setCompletingCycle(cycle);
                          }}
                        />
                      )}
                      <Button
                        label={t('delete.button')}
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={TrashIcon} size="sm" />}
                        onClick={() => setDeletingCycle(cycle)}
                      />
                    </>
                  )}
                </HStack>
              </HStack>
            </VStack>
          ))}
        </VStack>
      )}

      {selectedCycle && (
        <>
          <Divider />
          <CycleAnalytics ws={ws} projectKey={projectKey} cycle={selectedCycle} />
        </>
      )}

      <NewCycleDialog ws={ws} projectKey={projectKey} isOpen={newOpen} onOpenChange={setNewOpen} />

      <CompleteCycleDialog
        ws={ws}
        projectKey={projectKey}
        cycle={completingCycle}
        otherCycles={cycles.filter((c) => completingCycle && c.id !== completingCycle.id && c.status !== 'completed')}
        onClose={() => setCompletingCycle(null)}
        onCompleted={(name, count) => {
          setCompletingCycle(null);
          setRolloverBanner({name, count});
        }}
      />

      <AlertDialog
        isOpen={Boolean(deletingCycle)}
        onOpenChange={(open) => {
          if (!open) setDeletingCycle(null);
        }}
        title={t('delete.title', {name: deletingCycle?.name ?? ''})}
        description={t('delete.description')}
        actionLabel={t('delete.confirm')}
        cancelLabel={t('cancel')}
        isActionLoading={deleteCycle.isPending}
        onAction={() => {
          if (!deletingCycle) return;
          deleteCycle.mutate(deletingCycle.id, {
            onSuccess: () => setDeletingCycle(null),
          });
        }}
      />
    </VStack>
  );
}

function NewCycleDialog({
  ws,
  projectKey,
  isOpen,
  onOpenChange,
}: {
  ws: string;
  projectKey: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('Cycles.create');
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={480}>
      <DialogHeader title={t('dialogTitle')} onOpenChange={onOpenChange} />
      {isOpen && <NewCycleForm ws={ws} projectKey={projectKey} onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function NewCycleForm({ws, projectKey, onClose}: {ws: string; projectKey: string; onClose: () => void}) {
  const t = useTranslations('Cycles.create');
  const tCycles = useTranslations('Cycles');
  const create = useCreateCycle(ws, projectKey);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState<string>(todayDateOnly(0));
  const [endDate, setEndDate] = useState<string>(todayDateOnly(14));
  const [status, setStatus] = useState<CycleStatus>('upcoming');
  const [showErrors, setShowErrors] = useState(false);

  const parsed = CreateCycleRequest.safeParse({
    name,
    description: description.trim() ? description.trim() : null,
    startDate: startDate ? `${startDate}T00:00:00.000Z` : '',
    endDate: endDate ? `${endDate}T00:00:00.000Z` : '',
    status,
  });
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!parsed.success) return;
    create.mutate(parsed.data, {onSuccess: () => onClose()});
  };

  return (
    <form onSubmit={submit}>
      <VStack gap={4} padding={4}>
        {create.isError && <Banner status="error" title={t('failed')} />}
        <TextInput
          label={t('nameLabel')}
          placeholder={t('namePlaceholder')}
          value={name}
          onChange={setName}
          status={showErrors && invalid.has('name') ? {type: 'error', message: t('nameRequired')} : undefined}
          hasAutoFocus
        />
        <TextArea
          label={t('descriptionLabel')}
          placeholder={t('descriptionPlaceholder')}
          value={description}
          onChange={setDescription}
          rows={3}
        />
        <HStack gap={3} wrap="wrap">
          <StackItem size="fill">
            <DateInput
              label={t('startDateLabel')}
              value={startDate as DateValue}
              onChange={(val) => setStartDate(val ?? '')}
              status={showErrors && invalid.has('startDate') ? {type: 'error', message: t('dateInvalid')} : undefined}
            />
          </StackItem>
          <StackItem size="fill">
            <DateInput
              label={t('endDateLabel')}
              value={endDate as DateValue}
              onChange={(val) => setEndDate(val ?? '')}
              status={showErrors && invalid.has('endDate') ? {type: 'error', message: t('endDateInvalid')} : undefined}
            />
          </StackItem>
        </HStack>
        <Selector
          label={t('statusLabel')}
          options={[
            {value: 'upcoming', label: tCycles('status.upcoming')},
            {value: 'active', label: tCycles('status.active')},
          ]}
          value={status}
          onChange={(next) => {
            if (next === 'upcoming' || next === 'active') setStatus(next);
          }}
        />
        <HStack gap={2} hAlign="end">
          <Button label={tCycles('cancel')} variant="ghost" onClick={onClose} />
          <Button label={t('submit')} variant="primary" type="submit" isLoading={create.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}

function CompleteCycleDialog({
  ws,
  projectKey,
  cycle,
  otherCycles,
  onClose,
  onCompleted,
}: {
  ws: string;
  projectKey: string;
  cycle: Cycle | null;
  otherCycles: Cycle[];
  onClose: () => void;
  onCompleted: (name: string, rolledOverCount: number) => void;
}) {
  const t = useTranslations('Cycles.complete');
  return (
    <Dialog
      isOpen={Boolean(cycle)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      purpose="form"
      width={460}>
      <DialogHeader title={t('dialogTitle', {name: cycle?.name ?? ''})} onOpenChange={(open) => !open && onClose()} />
      {cycle && (
        <CompleteCycleForm
          ws={ws}
          projectKey={projectKey}
          cycle={cycle}
          otherCycles={otherCycles}
          onClose={onClose}
          onCompleted={onCompleted}
        />
      )}
    </Dialog>
  );
}

function CompleteCycleForm({
  ws,
  projectKey,
  cycle,
  otherCycles,
  onClose,
  onCompleted,
}: {
  ws: string;
  projectKey: string;
  cycle: Cycle;
  otherCycles: Cycle[];
  onClose: () => void;
  onCompleted: (name: string, rolledOverCount: number) => void;
}) {
  const t = useTranslations('Cycles.complete');
  const tCycles = useTranslations('Cycles');
  const complete = useCompleteCycle(ws, projectKey);
  const [rolloverTarget, setRolloverTarget] = useState<string>('');
  const incompleteCount = Math.max(0, cycle.taskCount - cycle.doneTaskCount);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    complete.mutate(
      {cycleId: cycle.id, rolloverCycleId: rolloverTarget || null},
      {onSuccess: (res) => onCompleted(res.cycle.name, res.rolledOverCount)},
    );
  };

  return (
    <form onSubmit={submit}>
      <VStack gap={4} padding={4}>
        {complete.isError && <Banner status="error" title={t('failed')} />}
        <Text type="body" color="secondary">
          {t('summary', {incomplete: incompleteCount, done: cycle.doneTaskCount})}
        </Text>
        <Selector
          label={t('rolloverLabel')}
          options={[
            {value: '', label: t('backlogOption')},
            ...otherCycles.map((c) => ({value: c.id, label: c.name})),
          ]}
          value={rolloverTarget}
          onChange={(val) => setRolloverTarget(val ?? '')}
        />
        <HStack gap={2} hAlign="end">
          <Button label={tCycles('cancel')} variant="ghost" onClick={onClose} />
          <Button label={t('confirm')} variant="primary" type="submit" isLoading={complete.isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
