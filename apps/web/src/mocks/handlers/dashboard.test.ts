import {DEFAULT_TASK_STATUSES, type Task} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {db, type MockProject} from '../db';
import {summarizeDashboard} from './dashboard';

const now = new Date('2026-12-04T12:00:00.000Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
const status = (id: string) => DEFAULT_TASK_STATUSES.find((s) => s.id === id)!;
const task = (statusId: string, over: Partial<Task> = {}): Task => ({...db.tasks[0]!, status: status(statusId), dueDate: null, ...over});
const project = (s: MockProject['status']): MockProject => ({...db.projects[0]!, status: s});

describe('summarizeDashboard', () => {
  it('counts tasks per status category, in order, with zeros', () => {
    const summary = summarizeDashboard([task('todo'), task('in_progress'), task('in_review'), task('done')], [], '7', now);
    expect(summary.byStatus).toEqual([
      {category: 'backlog', count: 0},
      {category: 'unstarted', count: 1},
      {category: 'started', count: 2},
      {category: 'done', count: 1},
      {category: 'canceled', count: 0},
    ]);
  });

  it('counts open, overdue, done within the range and active projects', () => {
    const tasks = [
      task('todo', {dueDate: '2026-12-03'}), // open, overdue
      task('in_progress', {dueDate: '2026-12-04'}), // open, due today: not overdue
      task('done', {dueDate: '2026-11-01', updatedAt: daysAgo(3)}), // done in 7 and 30, not overdue
      task('done', {updatedAt: daysAgo(20)}), // done in 30 only
      task('canceled', {dueDate: '2026-11-01'}),
    ];
    const projects = [project('active'), project('active'), project('paused')];
    expect(summarizeDashboard(tasks, projects, '7', now).stats).toEqual({open: 2, overdue: 1, doneInRange: 1, activeProjects: 2});
    expect(summarizeDashboard(tasks, projects, '30', now).stats.doneInRange).toBe(2);
  });
});
