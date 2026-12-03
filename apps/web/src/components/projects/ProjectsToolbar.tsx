'use client';

import {useTranslations} from 'next-intl';
import {ProjectStatus} from '@oxygen-pm/shared';
import {HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

export type ProjectsView = 'table' | 'grid';

/** Status filter and the table / grid switch of the projects page. */
export function ProjectsToolbar({
  view,
  status,
  onViewChange,
  onStatusChange,
}: {
  view: ProjectsView;
  status: ProjectStatus | null;
  onViewChange: (view: ProjectsView) => void;
  onStatusChange: (status: string | null) => void;
}) {
  const t = useTranslations('Projects');
  return (
    <HStack gap={2} hAlign="between" vAlign="center">
      <Selector
        label={t('filterStatus')}
        isLabelHidden
        placeholder={t('filterStatus')}
        size="sm"
        hasClear
        options={ProjectStatus.options.map((s) => ({value: s, label: t(`status.${s}`)}))}
        value={status}
        renderValue={(option) => t('statusClause', {value: option.label ?? option.value})}
        onChange={onStatusChange}
      />
      <SegmentedControl label={t('views.label')} size="sm" value={view} onChange={(v) => onViewChange(v === 'grid' ? 'grid' : 'table')}>
        <SegmentedControlItem value="table" label={t('views.table')} />
        <SegmentedControlItem value="grid" label={t('views.grid')} />
      </SegmentedControl>
    </HStack>
  );
}
