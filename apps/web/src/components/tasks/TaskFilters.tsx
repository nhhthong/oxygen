'use client';

import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {TaskPriority, type Project, type Task, type WorkspaceMember} from '@oxygen-pm/shared';
import {HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {statusNames, type TaskFilters as Filters} from './filterTasks';

type Field = keyof Filters;

/** `table-filter` row: a search box and one Selector chip per field. Projects show only in the workspace view. */
export function TaskFilters({
  tasks,
  members,
  projects,
  filters,
  onChange,
}: {
  tasks: Task[];
  members: WorkspaceMember[];
  projects?: Project[];
  filters: Filters;
  onChange: (field: Field, value: string | null) => void;
}) {
  const t = useTranslations('Tasks');
  // The box keeps its own text: a value read back from the URL lags behind fast typing.
  const [query, setQuery] = useState(filters.q ?? '');
  const fields: {field: Exclude<Field, 'q'>; options: {value: string; label: string}[]}[] = [
    {field: 'status', options: statusNames(tasks).map((name) => ({value: name, label: name}))},
    {field: 'priority', options: [...TaskPriority.options].reverse().map((p) => ({value: p, label: t(`priority.${p}`)}))},
    {
      field: 'assignee',
      options: [...members.map((m) => ({value: m.id, label: m.name})), {value: 'none', label: t('unassigned')}],
    },
    {field: 'label', options: [...new Set(tasks.flatMap((task) => task.labels))].sort().map((l) => ({value: l, label: l}))},
  ];
  if (projects) fields.push({field: 'project', options: projects.map((p) => ({value: p.id, label: p.name}))});

  return (
    <HStack gap={2} wrap="wrap" vAlign="center">
      <TextInput
        label={t('filters.search')}
        isLabelHidden
        placeholder={t('filters.search')}
        size="sm"
        width={240}
        startIcon="search"
        hasClear
        value={query}
        onChange={(value) => {
          setQuery(value);
          onChange('q', value || null);
        }}
      />
      {fields.map(({field, options}) => {
        const label = t(`filters.${field}`);
        return (
          <Selector
            key={field}
            label={label}
            isLabelHidden
            placeholder={label}
            size="sm"
            hasClear
            options={options}
            value={filters[field] ?? null}
            renderValue={(option) => t('filters.clause', {field: label, value: option.label ?? option.value})}
            onChange={(value) => onChange(field, value)}
          />
        );
      })}
    </HStack>
  );
}
