'use client';

import {useState} from 'react';
import {useFormatter, useTranslations} from 'next-intl';
import type {Project, Task, TaskPriority, WorkspaceMember} from '@oxygen-pm/shared';
import {HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {
  Table,
  useTableGroupedRows,
  useTableSortable,
  useTableSortableState,
  pixel,
  proportional,
  type TableColumn,
  type TableSortState,
} from '@astryxdesign/core/Table';
import {groupKey, groupOrder, type GroupField, type SortKey} from './groupTasks';

type Row = Task & Record<string, unknown>;

/** Key prefix the grouped-rows plugin gives its synthetic section-header rows. */
const GROUP_ROW_PREFIX = '__group_';
const NO_ROWS: Row[] = [];

const PRIORITY_RANK: Record<TaskPriority, number> = {urgent: 0, high: 1, medium: 2, low: 3, none: 4};

const comparators: Partial<Record<SortKey, (a: Row, b: Row) => number>> = {
  key: (a: Row, b: Row) => a.key.localeCompare(b.key, undefined, {numeric: true}),
  priority: (a: Row, b: Row) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  status: (a: Row, b: Row) => a.status.name.localeCompare(b.status.name),
  dueDate: (a: Row, b: Row) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'),
};

/**
 * Tasks as a sortable table (`table-grouped`), optionally in collapsible sections.
 * The project column shows only in the workspace-wide view. Pass `sort` and `onSortChange` to control the sort.
 */
export function TasksTable({
  ws,
  tasks,
  members,
  projects,
  groupBy = null,
  sort,
  onSortChange,
}: {
  ws: string;
  tasks: Task[];
  members: WorkspaceMember[];
  /** Pass to show the project column. */
  projects?: Project[];
  groupBy?: GroupField | null;
  sort?: TableSortState<SortKey>;
  onSortChange?: (sort: TableSortState<SortKey>) => void;
}) {
  const t = useTranslations('Tasks');
  const format = useFormatter();
  const {sortedData, sortConfig} = useTableSortableState<Row, SortKey>({
    data: tasks as Row[],
    defaultSort: [{sortKey: 'key', direction: 'ascending'}],
    sort,
    onSortChange,
    comparators,
  });
  const sortable = useTableSortable<Row, SortKey>(sortConfig);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name;

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const groupLabel = (key: string) => {
    if (groupBy === 'assignee') return nameOf(key) ?? t('unassigned');
    if (groupBy === 'priority') return t(`priority.${key as Task['priority']}`);
    return key;
  };
  const grouped = useTableGroupedRows<Row>({
    data: groupBy ? sortedData : NO_ROWS,
    groupBy: (task) => (groupBy ? groupKey(task, groupBy) : ''),
    collapsedGroups: collapsed,
    onToggleGroup: (key) =>
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    renderGroupHeader: (key, count) => t('groupHeader', {label: groupLabel(key), count}),
    getRowKey: (task) => task.id,
    groupOrder: groupBy ? groupOrder(groupBy, tasks, members) : [],
  });

  const columns: TableColumn<Row>[] = [
    {key: 'key', header: t('columns.key'), width: pixel(96), sortable: true, renderCell: (task) => <Text type="body">{task.key}</Text>},
    {
      key: 'title',
      header: t('columns.title'),
      width: proportional(3),
      sortable: true,
      renderCell: (task) => <Link href={`/${ws}/tasks/${task.key}`}>{task.title}</Link>,
    },
    {key: 'status', header: t('columns.status'), width: pixel(120), sortable: true, renderCell: (task) => <Text type="body">{task.status.name}</Text>},
    {
      key: 'priority',
      header: t('columns.priority'),
      width: pixel(120),
      sortable: true,
      renderCell: (task) => <Text type="body">{t(`priority.${task.priority}`)}</Text>,
    },
    {
      key: 'assignee',
      header: t('columns.assignee'),
      width: proportional(1),
      renderCell: (task) => {
        const name = nameOf(task.assigneeId);
        return name ? (
          <HStack gap={2} vAlign="center">
            <Avatar name={name} size="sm" tooltip={false} />
            <Text type="body" maxLines={1}>
              {name}
            </Text>
          </HStack>
        ) : (
          <Text type="body" color="secondary">
            {t('unassigned')}
          </Text>
        );
      },
    },
    {
      key: 'labels',
      header: t('columns.labels'),
      width: pixel(160),
      renderCell: (task) => (
        <HStack gap={1}>
          {task.labels.map((label) => (
            <Badge key={label} label={label} />
          ))}
        </HStack>
      ),
    },
    {
      key: 'dueDate',
      header: t('columns.dueDate'),
      width: pixel(112),
      sortable: true,
      renderCell: (task) => (
        <Text type="supporting" color="secondary">
          {task.dueDate ? format.dateTime(new Date(`${task.dueDate}T00:00:00`), {month: 'short', day: 'numeric'}) : t('noDue')}
        </Text>
      ),
    },
  ];
  if (projects) {
    columns.push({
      key: 'project',
      header: t('columns.project'),
      width: proportional(1),
      renderCell: (task) => (
        <Text type="body" maxLines={1}>
          {projects.find((p) => p.id === task.projectId)?.name}
        </Text>
      ),
    });
  }

  if (!groupBy) {
    return (
      <Table<Row>
        data={sortedData}
        columns={columns}
        idKey="id"
        density="compact"
        dividers="rows"
        textOverflow="truncate"
        hasHover
        plugins={{sortable}}
      />
    );
  }
  // The table renders every cell of a section-header row before the plugin drops them; those rows are not tasks.
  const isHeader = (row: Row) => grouped.idKey(row).startsWith(GROUP_ROW_PREFIX);
  const safeColumns = columns.map((col) =>
    col.renderCell ? {...col, renderCell: (row: Row) => (isHeader(row) ? null : col.renderCell!(row))} : col,
  );
  return (
    <Table<Row>
      data={grouped.data}
      columns={safeColumns}
      idKey={grouped.idKey}
      density="compact"
      dividers="rows"
      textOverflow="truncate"
      hasHover
      plugins={{sortable, grouped: grouped.plugin}}
    />
  );
}
