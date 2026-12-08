'use client';

import {useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent} from 'react';
import {useTranslations} from 'next-intl';
import {useToast} from '@astryxdesign/core/Toast';
import {useUpdateTask} from '@/api/tasks';
import type {Task, TaskStatus} from '@oxygen-pm/shared';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {Link} from '@astryxdesign/core/Link';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';

const DRAG_THRESHOLD = 4;
const boardStyle: CSSProperties = {height: '100%', overflowX: 'auto', padding: 'var(--spacing-4)', alignItems: 'stretch'};
const columnStyle: CSSProperties = {width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column', maxHeight: '100%'};
const columnBodyStyle: CSSProperties = {overflowY: 'auto', minHeight: 80, flex: 1};
const cardStyle: CSSProperties = {cursor: 'grab', userSelect: 'none', touchAction: 'manipulation'};

type Drag = {id: string; x: number; y: number; offsetX: number; offsetY: number; width: number; over: string | null};

/**
 * Astryx `kanban-board`: one column per project status. Cards move by pointer drag or the card menu.
 * A move is saved; the card shows it at once and snaps back if the API refuses.
 */
export function KanbanBoard({ws, tasks, statuses}: {ws: string; tasks: Task[]; statuses: TaskStatus[]}) {
  const t = useTranslations('Board');
  const tTasks = useTranslations('Tasks');
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [drag, setDrag] = useState<Drag | null>(null);
  const columnEls = useRef(new Map<string, HTMLElement>());
  const teardown = useRef<(() => void) | null>(null);
  useEffect(() => () => teardown.current?.(), []);

  const byColumn = useMemo(() => {
    const map = new Map(statuses.map((s) => [s.id, [] as Task[]]));
    for (const task of tasks) map.get(moves[task.id] ?? task.status.id)?.push(task);
    return map;
  }, [tasks, statuses, moves]);
  const update = useUpdateTask(ws);
  const showToast = useToast();
  const move = (taskId: string, statusId: string) => {
    const task = tasks.find((candidate) => candidate.id === taskId);
    if (!task || (moves[taskId] ?? task.status.id) === statusId) return;
    setMoves((prev) => ({...prev, [taskId]: statusId}));
    update
      .mutateAsync({key: task.key, statusId})
      .catch(() => showToast({body: t('moveFailed'), type: 'error'}))
      .finally(() =>
        setMoves((prev) => {
          const rest = {...prev};
          delete rest[taskId];
          return rest;
        }),
      );
  };

  const columnAt = (x: number, y: number) => {
    for (const [id, el] of columnEls.current) {
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return id;
    }
    return null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>, taskId: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('a, button, [role="menu"], [role="menuitem"]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const start = {x: e.clientX, y: e.clientY};
    let current: Drag | null = null;
    const onMove = (ev: PointerEvent) => {
      if (!current && Math.abs(ev.clientX - start.x) + Math.abs(ev.clientY - start.y) < DRAG_THRESHOLD) return;
      current = {
        id: taskId,
        x: ev.clientX,
        y: ev.clientY,
        offsetX: start.x - rect.left,
        offsetY: start.y - rect.top,
        width: rect.width,
        over: columnAt(ev.clientX, ev.clientY),
      };
      setDrag(current);
    };
    const onUp = () => {
      teardown.current?.();
      if (current?.over) move(taskId, current.over);
      setDrag(null);
    };
    const onCancel = () => {
      current = null;
      teardown.current?.();
      setDrag(null);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onCancel();
      }
    };
    teardown.current = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKeyDown);
      teardown.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKeyDown);
  };

  const cardBody = (task: Task) => (
    <VStack gap={2}>
      <HStack gap={1} vAlign="center" hAlign="between">
        <HStack gap={1} wrap="wrap">
          <Badge label={task.key} />
          {task.priority !== 'none' && <Badge label={tTasks(`priority.${task.priority}`)} variant={task.priority === 'urgent' ? 'error' : 'neutral'} />}
          {(task.subtaskCount ?? 0) > 0 && (
            <Badge
              label={t('subtaskProgress', {done: task.subtaskDoneCount ?? 0, total: task.subtaskCount ?? 0})}
              variant={task.subtaskDoneCount === task.subtaskCount ? 'success' : 'neutral'}
            />
          )}
          {(task.blockedByCount ?? 0) > 0 && <Badge label={t('blocked')} variant="warning" />}
        </HStack>
        <MoreMenu
          label={t('cardActions', {key: task.key})}
          size="sm"
          items={statuses
            .filter((s) => s.id !== (moves[task.id] ?? task.status.id))
            .map((s) => ({label: t('moveTo', {status: s.name}), onClick: () => move(task.id, s.id)}))}
        />
      </HStack>
      <Link href={`/${ws}/tasks/${task.key}`}>{task.title}</Link>
    </VStack>
  );
  const dragged = drag ? tasks.find((task) => task.id === drag.id) : undefined;

  return (
    <HStack gap={3} style={boardStyle} role="list" aria-label={t('label')}>
      {statuses.map((status) => {
        const cards = byColumn.get(status.id) ?? [];
        const isOver = drag?.over === status.id;
        return (
          <Card
            key={status.id}
            variant={isOver ? 'blue' : 'muted'}
            padding={2}
            style={columnStyle}
            role="listitem"
            aria-label={status.name}
            ref={(el: HTMLDivElement | null) => {
              if (el) columnEls.current.set(status.id, el);
              else columnEls.current.delete(status.id);
            }}>
            <HStack hAlign="between" vAlign="center" padding={2}>
              <Heading level={2}>{status.name}</Heading>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {cards.length}
              </Text>
            </HStack>
            <VStack gap={2} style={columnBodyStyle}>
              {cards.length === 0 && (
                <Text type="supporting" color="secondary">
                  {t('empty')}
                </Text>
              )}
              {cards.map((task) => (
                <Card
                  key={task.id}
                  padding={3}
                  data-task={task.key}
                  style={{...cardStyle, opacity: drag?.id === task.id ? 0.4 : 1}}
                  onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => onPointerDown(e, task.id)}>
                  {cardBody(task)}
                </Card>
              ))}
            </VStack>
          </Card>
        );
      })}
      {drag && dragged && (
        <Card
          padding={3}
          elevation="high"
          aria-hidden
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: drag.width,
            transform: `translate(${drag.x - drag.offsetX}px, ${drag.y - drag.offsetY}px)`,
            pointerEvents: 'none',
            zIndex: 1000,
          }}>
          {cardBody(dragged)}
        </Card>
      )}
    </HStack>
  );
}
