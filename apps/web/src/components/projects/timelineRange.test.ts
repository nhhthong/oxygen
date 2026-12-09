import {describe, expect, it} from 'vitest';
import {barFor, makeWindow, parseDate, splitScheduled, startOfWeek, weekBuckets} from './timelineRange';

const d = (s: string) => parseDate(s);

describe('timelineRange', () => {
  it('snaps to Monday', () => {
    expect(new Date(startOfWeek(d('2026-12-09'))).toISOString().slice(0, 10)).toBe('2026-12-07');
    expect(new Date(startOfWeek(d('2026-12-13'))).toISOString().slice(0, 10)).toBe('2026-12-07');
  });

  it('builds window and shifts by weeks', () => {
    const w = makeWindow(d('2026-12-09'), 1, 4);
    expect(new Date(w.start).toISOString().slice(0, 10)).toBe('2026-12-14');
    expect(w.end - w.start).toBe(28 * 86_400_000);
    expect(weekBuckets(w)).toHaveLength(4);
    expect(weekBuckets(w)[1]).toMatchObject({leftPct: 25, widthPct: 25});
  });

  it('computes bar offsets and clamps', () => {
    const w = makeWindow(d('2026-12-07'), 0, 4);
    expect(barFor(w, d('2026-12-07'), d('2026-12-13'))).toEqual({leftPct: 0, widthPct: 25});
    const clamped = barFor(w, d('2026-11-01'), d('2026-12-07'));
    expect(clamped?.leftPct).toBe(0);
    expect(clamped?.widthPct).toBeCloseTo(100 / 28, 5);
    expect(barFor(w, d('2026-12-01'), d('2027-03-01'))).toEqual({leftPct: 0, widthPct: 100});
    expect(barFor(w, d('2026-01-01'), d('2026-02-01'))).toBeNull();
    expect(barFor(w, d('2027-02-01'), d('2027-02-02'))).toBeNull();
  });

  it('splits scheduled from unscheduled', () => {
    const r = splitScheduled([
      {id: 'a', dueDate: '2026-12-10'},
      {id: 'b', dueDate: null},
      {id: 'c', dueDate: '2026-12-08'},
    ]);
    expect(r.scheduled.map((t) => t.id)).toEqual(['c', 'a']);
    expect(r.unscheduled.map((t) => t.id)).toEqual(['b']);
  });
});
