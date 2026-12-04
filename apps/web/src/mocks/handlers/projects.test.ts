import {DEFAULT_TASK_STATUSES, ProjectSummary, type Task} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {db} from '../db';
import {createProject, summarize} from './projects';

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

describe('createProject', () => {
  const workspace = db.workspaces.find((w) => w.slug === 'acme')!;

  it('answers 409 for a key the workspace already uses', () => {
    expect(createProject(workspace.id, {name: 'Again', key: 'OXY', description: ''}, 'u_p1')).toEqual({
      code: 'project_key_taken',
      status: 409,
    });
  });

  it('creates an active project with default statuses, the creator as lead and member, and an unused colour', () => {
    const used = db.projects.filter((p) => p.workspaceId === workspace.id).map((p) => p.color);
    const result = createProject(workspace.id, {name: 'Design', key: 'DSN', description: ''}, 'u_p1');
    if ('code' in result) throw new Error(result.code);
    expect(ProjectSummary.parse(result)).toEqual(result);
    expect(result).toMatchObject({key: 'DSN', name: 'Design', status: 'active', leadId: 'u_p1', memberIds: ['u_p1'], progress: 0});
    expect(used).not.toContain(result.color);
    expect(db.projects.find((p) => p.key === 'DSN')!.statuses).toEqual(DEFAULT_TASK_STATUSES);
  });
});
