import {DEFAULT_TASK_STATUSES, ProjectSummary, type Task} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {db} from '../db';
import {summarize} from './projects';

const status = (id: string) => DEFAULT_TASK_STATUSES.find((s) => s.id === id)!;
const project = db.projects.find((p) => p.key === 'OXY')!;
const task = (id: string, statusId: string): Task => ({
  ...db.tasks[0]!,
  id,
  projectId: project.id,
  status: status(statusId),
});

describe('summarize', () => {
  it('counts done against all but canceled tasks, and open tasks', () => {
    const tasks = [task('a', 'done'), task('b', 'todo'), task('c', 'in_review'), task('d', 'canceled')];
    const summary = summarize(project, tasks);
    expect(summary.progress).toBe(33);
    expect(summary.openTasks).toBe(2);
    expect(ProjectSummary.parse(summary)).toEqual(summary);
  });

  it('is 0 % for a project without counted tasks', () => {
    expect(summarize(project, [task('d', 'canceled')]).progress).toBe(0);
  });

  it('lists members from the project-member table', () => {
    const summary = summarize(project, []);
    expect(summary.memberIds).toEqual(db.projectMembers.filter((m) => m.projectId === project.id).map((m) => m.userId));
    expect(summary.memberIds).toContain(summary.leadId);
  });
});
