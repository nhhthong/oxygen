import {describe, expect, it} from 'vitest';
import {DashboardQuery, DashboardSummary} from './dashboard';

describe('DashboardSummary', () => {
  it('accepts status counts and rejects an unknown category', () => {
    const stats = {open: 1, overdue: 0, doneInRange: 2, activeProjects: 1};
    expect(DashboardSummary.safeParse({range: '7', stats, byStatus: [{category: 'done', count: 3}], projects: [], workload: [], activity: []}).success).toBe(true);
    expect(DashboardSummary.safeParse({range: '7', stats, byStatus: [{category: 'blocked', count: 3}], projects: [], workload: [], activity: []}).success).toBe(false);
  });
});

describe('DashboardQuery', () => {
  it('defaults to 7 days and takes only 7, 30 or 90', () => {
    expect(DashboardQuery.parse({})).toEqual({range: '7'});
    expect(DashboardQuery.parse({range: '90'})).toEqual({range: '90'});
    expect(DashboardQuery.safeParse({range: '14'}).success).toBe(false);
  });
});
