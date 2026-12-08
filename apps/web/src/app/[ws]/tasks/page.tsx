'use client';

import {use, useState, type FormEvent} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {XMarkIcon} from '@heroicons/react/24/outline';
import {
  CreateSavedViewRequest,
  MEMBER_MANAGERS,
  WORKSPACE_WRITERS,
  type SavedView,
  type SavedViewFilters,
} from '@oxygen-pm/shared';
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useSession} from '@/api/auth';
import {useBulkUpdateTasks, useInfiniteTasks} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {useCreateSavedView, useDeleteSavedView, useSavedViews, useWorkspaceHome} from '@/api/workspaces';
import {TasksTable} from '@/components/tasks/TasksTable';
import {TaskFilters} from '@/components/tasks/TaskFilters';
import {filterTasks, parseTaskFilters} from '@/components/tasks/filterTasks';
import {GROUP_FIELDS, formatSort, parseGroupField, parseSort} from '@/components/tasks/groupTasks';

type View = 'all' | 'mine';
const PAGE_SIZE = 50;

/** All tasks of the workspace; `?view=mine` narrows to the signed-in user's; filters, grouping and sort live in the URL too. */
export default function TasksPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Tasks');
  const searchParams = useSearchParams();
  const view: View = searchParams.get('view') === 'mine' ? 'mine' : 'all';
  const filters = parseTaskFilters(searchParams);
  const groupBy = parseGroupField(searchParams.get('group'));
  const sort = parseSort(searchParams.get('sort'));
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [isSavingView, setSavingView] = useState(false);

  // Native replaceState updates the URL at once and Next syncs useSearchParams to it;
  // router.replace would lose keystrokes typed while its navigation is pending.
  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    const query = next.toString();
    window.history.replaceState(null, '', query ? `/${ws}/tasks?${query}` : `/${ws}/tasks`);
  };

  const applyView = (saved: SavedView) => {
    const next = new URLSearchParams();
    if (saved.filters.mine) next.set('view', 'mine');
    if (saved.filters.status) next.set('status', saved.filters.status);
    if (saved.filters.priority) next.set('priority', saved.filters.priority);
    if (saved.filters.assignee) next.set('assignee', saved.filters.assignee);
    if (saved.filters.label) next.set('label', saved.filters.label);
    if (saved.filters.project) next.set('project', saved.filters.project);
    if (saved.filters.search) next.set('q', saved.filters.search);
    if (saved.filters.sort) next.set('sort', saved.filters.sort);
    if (saved.filters.group) next.set('group', saved.filters.group);
    const query = next.toString();
    window.history.replaceState(null, '', query ? `/${ws}/tasks?${query}` : `/${ws}/tasks`);
    setFilterResetKey((k) => k + 1);
  };

  const currentViewFilters = (): SavedViewFilters => {
    const out: SavedViewFilters = {};
    if (filters.status) out.status = filters.status;
    if (filters.priority) out.priority = filters.priority;
    if (filters.assignee) out.assignee = filters.assignee;
    if (filters.label) out.label = filters.label;
    if (filters.project) out.project = filters.project;
    if (filters.q) out.search = filters.q;
    const formattedSort = formatSort(sort);
    if (formattedSort) out.sort = formattedSort;
    if (groupBy) out.group = groupBy;
    if (view === 'mine') out.mine = true;
    return out;
  };

  const session = useSession().data;
  const me = session?.user.id;
  const myRole = session?.workspaces.find((w) => w.slug === ws)?.role;
  const canWrite = myRole !== undefined && (WORKSPACE_WRITERS as readonly string[]).includes(myRole);
  const canManage = myRole !== undefined && (MEMBER_MANAGERS as readonly string[]).includes(myRole);

  const tasks = useInfiniteTasks(ws, view === 'mine' ? {assignee: 'me', limit: PAGE_SIZE} : {limit: PAGE_SIZE});
  const members = useMembers(ws);
  const home = useWorkspaceHome(ws);
  const savedViews = useSavedViews(ws);
  const deleteView = useDeleteSavedView(ws);
  const bulkUpdate = useBulkUpdateTasks(ws);

  const allTasks = tasks.data?.pages.flatMap((page) => page.tasks);
  const shown = allTasks && filterTasks(allTasks, filters);
  const loadMoreButton = tasks.hasNextPage ? (
    <Center axis="horizontal" padding={4}>
      <Button
        label={tasks.isFetchingNextPage ? t('loadingMore') : t('loadMore')}
        variant="secondary"
        size="sm"
        isLoading={tasks.isFetchingNextPage}
        onClick={() => void tasks.fetchNextPage()}
      />
    </Center>
  ) : null;

  let content;
  if (tasks.isError || members.isError || home.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!allTasks || !shown || !members.data || !home.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  } else if (shown.length === 0) {
    content = (
      <VStack gap={2}>
        <Center axis="both" padding={6}>
          <Text type="body" color="secondary">
            {t('filters.noMatch')}
          </Text>
        </Center>
        {loadMoreButton}
      </VStack>
    );
  } else {
    content = (
      <VStack gap={0}>
        <TasksTable
          ws={ws}
          tasks={shown}
          members={members.data.members}
          projects={home.data.projects}
          groupBy={groupBy}
          sort={sort}
          onSortChange={(next) => setParam('sort', formatSort(next))}
          bulk={{apply: bulkUpdate.mutateAsync, isPending: bulkUpdate.isPending, isError: bulkUpdate.isError}}
        />
        {loadMoreButton}
      </VStack>
    );
  }

  const viewsList = savedViews.data?.views ?? [];

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={1}>{t('title')}</Heading>
              {allTasks && shown && (
                <Text type="supporting" color="secondary">
                  {shown.length === allTasks.length
                    ? t('count', {count: shown.length})
                    : t('filters.countFiltered', {shown: shown.length, count: allTasks.length})}
                </Text>
              )}
            </VStack>
            <TabList
              value={view}
              onChange={(next) => setParam('view', next === 'mine' ? 'mine' : null)}
              role="tablist"
              aria-label={t('views.label')}>
              <Tab value="all" label={t('views.all')} />
              <Tab value="mine" label={t('views.mine')} />
            </TabList>
            {(viewsList.length > 0 || canWrite) && (
              <HStack gap={2} wrap="wrap" vAlign="center">
                {viewsList.length > 0 && (
                  <Text type="supporting" color="secondary">
                    {t('savedViews.label')}
                  </Text>
                )}
                {viewsList.map((saved) => (
                  <HStack key={saved.id} gap={1} vAlign="center">
                    <Button label={saved.name} variant="secondary" size="sm" onClick={() => applyView(saved)} />
                    {(saved.userId === me || canManage) && (
                      <Button
                        label={t('savedViews.delete', {name: saved.name})}
                        isIconOnly
                        variant="ghost"
                        size="sm"
                        icon={<Icon icon={XMarkIcon} size="sm" />}
                        onClick={() => deleteView.mutate(saved.id)}
                      />
                    )}
                  </HStack>
                ))}
                {canWrite && (
                  <Button label={t('savedViews.save')} variant="ghost" size="sm" onClick={() => setSavingView(true)} />
                )}
              </HStack>
            )}
            {allTasks && members.data && home.data && (
              <HStack gap={2} hAlign="between" vAlign="start">
                <TaskFilters
                  key={filterResetKey}
                  tasks={allTasks}
                  members={members.data.members}
                  projects={home.data.projects}
                  filters={filters}
                  onChange={setParam}
                />
                <Selector
                  label={t('group.label')}
                  isLabelHidden
                  placeholder={t('group.label')}
                  size="sm"
                  hasClear
                  options={GROUP_FIELDS.map((field) => ({value: field, label: t(`group.${field}`)}))}
                  value={groupBy}
                  renderValue={(option) => t('group.clause', {value: option.label ?? option.value})}
                  onChange={(value) => setParam('group', value)}
                />
              </HStack>
            )}
          </VStack>
          <SaveViewDialog
            ws={ws}
            isOpen={isSavingView}
            onOpenChange={setSavingView}
            getFilters={currentViewFilters}
          />
        </LayoutHeader>
      }
      content={<LayoutContent padding={0}>{content}</LayoutContent>}
    />
  );
}

function SaveViewDialog({
  ws,
  isOpen,
  onOpenChange,
  getFilters,
}: {
  ws: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  getFilters: () => SavedViewFilters;
}) {
  const t = useTranslations('Tasks.savedViews');
  const create = useCreateSavedView(ws);
  const [name, setName] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const parsed = CreateSavedViewRequest.safeParse({name, filters: getFilters()});

  const close = (open: boolean) => {
    onOpenChange(open);
    if (!open) {
      setName('');
      setShowErrors(false);
      create.reset();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!parsed.success) return;
    create.mutate(parsed.data, {onSuccess: () => close(false)});
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={close} purpose="form" width={440}>
      <DialogHeader title={t('dialogTitle')} onOpenChange={close} />
      <form onSubmit={submit} noValidate>
        <VStack gap={4} padding={4}>
          {create.isError && <Banner status="error" title={t('saveFailed')} />}
          <TextInput
            label={t('name')}
            isRequired
            hasAutoFocus
            value={name}
            onChange={setName}
            status={showErrors && !parsed.success ? {type: 'error', message: t('nameError')} : undefined}
          />
          <HStack gap={2} hAlign="end">
            <Button label={t('cancel')} variant="ghost" onClick={() => close(false)} />
            <Button label={t('confirm')} variant="primary" type="submit" isLoading={create.isPending} />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  );
}
