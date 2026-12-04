'use client';

import {use} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {HStack, Layout, LayoutContent, LayoutHeader, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {useBulkUpdateTasks, useTasks} from '@/api/tasks';
import {useMembers} from '@/api/members';
import {useWorkspaceHome} from '@/api/workspaces';
import {TasksTable} from '@/components/tasks/TasksTable';
import {TaskFilters} from '@/components/tasks/TaskFilters';
import {filterTasks, parseTaskFilters} from '@/components/tasks/filterTasks';
import {GROUP_FIELDS, formatSort, parseGroupField, parseSort} from '@/components/tasks/groupTasks';

type View = 'all' | 'mine';

/** All tasks of the workspace; `?view=mine` narrows to the signed-in user's; filters, grouping and sort live in the URL too. */
export default function TasksPage({params}: {params: Promise<{ws: string}>}) {
  const {ws} = use(params);
  const t = useTranslations('Tasks');
  const searchParams = useSearchParams();
  const view: View = searchParams.get('view') === 'mine' ? 'mine' : 'all';
  const filters = parseTaskFilters(searchParams);
  const groupBy = parseGroupField(searchParams.get('group'));
  const sort = parseSort(searchParams.get('sort'));
  // Native replaceState updates the URL at once and Next syncs useSearchParams to it;
  // router.replace would lose keystrokes typed while its navigation is pending.
  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    const query = next.toString();
    window.history.replaceState(null, '', query ? `/${ws}/tasks?${query}` : `/${ws}/tasks`);
  };
  const tasks = useTasks(ws, view === 'mine' ? {assignee: 'me'} : {});
  const members = useMembers(ws);
  const home = useWorkspaceHome(ws);
  const bulkUpdate = useBulkUpdateTasks(ws);

  const shown = tasks.data && filterTasks(tasks.data.tasks, filters);

  let content;
  if (tasks.isError || members.isError || home.isError) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body">{t('loadFailed')}</Text>
      </Center>
    );
  } else if (!tasks.data || !shown || !members.data || !home.data) {
    content = (
      <Center axis="both" padding={6}>
        <Spinner size="lg" aria-label={t('loading')} />
      </Center>
    );
  } else if (shown.length === 0) {
    content = (
      <Center axis="both" padding={6}>
        <Text type="body" color="secondary">
          {t('filters.noMatch')}
        </Text>
      </Center>
    );
  } else {
    content = (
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
    );
  }

  return (
    <Layout
      height="fill"
      header={
        <LayoutHeader hasDivider padding={4}>
          <VStack gap={3}>
            <VStack gap={1}>
              <Heading level={1}>{t('title')}</Heading>
              {tasks.data && shown && (
                <Text type="supporting" color="secondary">
                  {shown.length === tasks.data.tasks.length
                    ? t('count', {count: shown.length})
                    : t('filters.countFiltered', {shown: shown.length, count: tasks.data.tasks.length})}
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
            {tasks.data && members.data && home.data && (
              <HStack gap={2} hAlign="between" vAlign="start">
                <TaskFilters
                  tasks={tasks.data.tasks}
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
        </LayoutHeader>
      }
      content={<LayoutContent padding={0}>{content}</LayoutContent>}
    />
  );
}
