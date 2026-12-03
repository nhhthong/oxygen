'use client';

import {useFormatter, useTranslations} from 'next-intl';
import type {ProjectStatus, ProjectSummary, WorkspaceMember} from '@oxygen-pm/shared';
import {HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Table, useTableSortable, useTableSortableState, pixel, proportional, type TableColumn} from '@astryxdesign/core/Table';

type Row = ProjectSummary & Record<string, unknown>;

export const STATUS_DOT: Record<ProjectStatus, 'success' | 'warning' | 'accent' | 'neutral'> = {
  active: 'success',
  paused: 'warning',
  completed: 'accent',
  archived: 'neutral',
};
const STATUS_RANK: Record<ProjectStatus, number> = {active: 0, paused: 1, completed: 2, archived: 3};

const comparators = {
  status: (a: Row, b: Row) => STATUS_RANK[a.status] - STATUS_RANK[b.status],
  // Projects without an end date sort last.
  endDate: (a: Row, b: Row) => (a.endDate ?? '9999').localeCompare(b.endDate ?? '9999'),
};

/** Astryx `table` template: one row per project, sortable columns. */
export function ProjectsTable({ws, projects, members}: {ws: string; projects: ProjectSummary[]; members: WorkspaceMember[]}) {
  const t = useTranslations('Projects');
  const format = useFormatter();
  const {sortedData, sortConfig} = useTableSortableState<Row>({
    data: projects as Row[],
    defaultSort: [{sortKey: 'name', direction: 'ascending'}],
    comparators,
  });
  const sortable = useTableSortable<Row>(sortConfig);
  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.name;

  const columns: TableColumn<Row>[] = [
    {
      key: 'name',
      header: t('columns.name'),
      width: proportional(2),
      sortable: true,
      renderCell: (p) => (
        <HStack gap={2} vAlign="center">
          <Badge variant={p.color} label={p.key} />
          <Link href={`/${ws}/projects/${p.key}`}>{p.name}</Link>
        </HStack>
      ),
    },
    {
      key: 'lead',
      header: t('columns.lead'),
      width: proportional(1),
      renderCell: (p) => {
        const name = nameOf(p.leadId);
        return name ? (
          <HStack gap={2} vAlign="center">
            <Avatar name={name} size="sm" tooltip={false} />
            <Text type="body" maxLines={1}>
              {name}
            </Text>
          </HStack>
        ) : (
          <Text type="body" color="secondary">
            {t('noLead')}
          </Text>
        );
      },
    },
    {
      key: 'progress',
      header: t('columns.progress'),
      width: pixel(160),
      sortable: true,
      renderCell: (p) => <ProgressBar label={t('progressLabel', {name: p.name})} isLabelHidden hasValueLabel value={p.progress} />,
    },
    {
      key: 'openTasks',
      header: t('columns.openTasks'),
      width: pixel(112),
      sortable: true,
      renderCell: (p) => <Text type="body">{p.openTasks}</Text>,
    },
    {
      key: 'status',
      header: t('columns.status'),
      width: pixel(136),
      sortable: true,
      renderCell: (p) => (
        <HStack gap={2} vAlign="center">
          <StatusDot variant={STATUS_DOT[p.status]} label={t(`status.${p.status}`)} />
          <Text type="body">{t(`status.${p.status}`)}</Text>
        </HStack>
      ),
    },
    {
      key: 'endDate',
      header: t('columns.endDate'),
      width: pixel(128),
      sortable: true,
      renderCell: (p) => (
        <Text type="supporting" color="secondary">
          {p.endDate ? format.dateTime(new Date(`${p.endDate}T00:00:00`), {dateStyle: 'medium'}) : t('noDate')}
        </Text>
      ),
    },
  ];

  return (
    <Table<Row>
      data={sortedData}
      columns={columns}
      idKey="id"
      density="balanced"
      dividers="rows"
      textOverflow="truncate"
      hasHover
      plugins={{sortable}}
    />
  );
}
