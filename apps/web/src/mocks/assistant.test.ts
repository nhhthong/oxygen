import {isOpenStatus} from '@oxygen-pm/shared';
import {describe, expect, it} from 'vitest';
import {FALLBACK_REPLY, assistantReply} from './assistant';
import {buildSeed} from './seed';

const today = '2026-12-03';
const seed = buildSeed(new Date(`${today}T12:00:00Z`));
const context = {userId: 'u_ada', today, tasks: seed.tasks, projects: seed.projects};

describe('assistantReply', () => {
  it('answers "my tasks" with the open task count from the seed', () => {
    const count = seed.tasks.filter((t) => t.assigneeId === 'u_ada' && isOpenStatus(t.status)).length;
    expect(assistantReply('What are my tasks?', context)).toMatch(new RegExp(`^You have ${count} open tasks\\.`));
  });

  it('counts overdue open tasks', () => {
    const count = seed.tasks.filter((t) => isOpenStatus(t.status) && t.dueDate !== null && t.dueDate < today).length;
    expect(assistantReply('Which tasks are overdue?', context)).toBe(`${count} open tasks in this workspace are overdue.`);
  });

  it('lists the projects', () => {
    expect(assistantReply('List projects', context)).toContain('Oxygen Web (OXY)');
  });

  it('falls back for anything else', () => {
    expect(assistantReply('Write me a poem', context)).toBe(FALLBACK_REPLY);
  });
});
