import {describe, expect, it} from 'vitest';
import {DashboardSummary} from './dashboard';

describe('DashboardSummary', () => {
  it('accepts status counts and rejects an unknown category', () => {
    expect(DashboardSummary.safeParse({byStatus: [{category: 'done', count: 3}]}).success).toBe(true);
    expect(DashboardSummary.safeParse({byStatus: [{category: 'blocked', count: 3}]}).success).toBe(false);
  });
});
