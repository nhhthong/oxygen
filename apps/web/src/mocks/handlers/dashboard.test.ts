import {DEFAULT_TASK_STATUSES, type Task} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {db} from '../db';
import {summarizeDashboard} from './dashboard';

const status = (id: string) => DEFAULT_TASK_STATUSES.find((s) => s.id === id)!;
const task = (statusId: string): Task => ({...db.tasks[0]!, status: status(statusId)});

describe('summarizeDashboard', () => {
  it('counts tasks per status category, in order, with zeros', () => {
    const summary = summarizeDashboard([task('todo'), task('in_progress'), task('in_review'), task('done')]);
    expect(summary.byStatus).toEqual([
      {category: 'backlog', count: 0},
      {category: 'unstarted', count: 1},
      {category: 'started', count: 2},
      {category: 'done', count: 1},
      {category: 'canceled', count: 0},
    ]);
  });
});
