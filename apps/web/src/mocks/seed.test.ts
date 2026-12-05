import {Task, TaskActivity, TaskComment, isOpenStatus} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {buildSeed} from './seed';

const today = new Date('2026-12-03T12:00:00Z');

describe('seed', () => {
  const seed = buildSeed(today);

  it('is deterministic', () => {
    expect(buildSeed(today)).toEqual(seed);
  });

  it('has the decided size', () => {
    expect(seed.workspaces).toHaveLength(1);
    expect(seed.users).toHaveLength(8);
    expect(seed.projects).toHaveLength(4);
    expect(seed.tasks.length).toBeGreaterThanOrEqual(110);
    expect(seed.tasks.length).toBeLessThanOrEqual(130);
    expect(seed.comments.length).toBeGreaterThan(0);
    expect(seed.activity.length).toBeGreaterThan(seed.tasks.length);
  });

  it('matches the shared schemas', () => {
    for (const task of seed.tasks) Task.parse(task);
    for (const comment of seed.comments) TaskComment.parse(comment);
    for (const entry of seed.activity) TaskActivity.parse(entry);
  });

  it('has a project-member table with each lead as a member, and every project status but archived', () => {
    for (const project of seed.projects) {
      expect(seed.projectMembers).toContainEqual({projectId: project.id, userId: project.leadId});
    }
    expect(new Set(seed.projects.map((p) => p.status))).toEqual(new Set(['active', 'paused', 'completed']));
  });

  it('has unique task keys and emails', () => {
    expect(new Set(seed.tasks.map((t) => t.key)).size).toBe(seed.tasks.length);
    expect(new Set(seed.users.map((u) => u.email)).size).toBe(seed.users.length);
  });

  it('gives Ada at least five open tasks with a due date', () => {
    const mine = seed.tasks.filter((t) => t.assigneeId === 'u_ada' && isOpenStatus(t.status) && t.dueDate);
    expect(mine.length).toBeGreaterThanOrEqual(5);
  });

  it('gives completed projects zero open tasks and OXY at least two Todo tasks', () => {
    for (const project of seed.projects.filter((p) => p.status === 'completed')) {
      const open = seed.tasks.filter((t) => t.projectId === project.id && isOpenStatus(t.status));
      expect(open).toHaveLength(0);
    }
    const oxyTodo = seed.tasks.filter((t) => t.projectId === 'p_oxy' && t.status.name === 'Todo');
    expect(oxyTodo.length).toBeGreaterThanOrEqual(2);
  });
});
