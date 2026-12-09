const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;
export const DEFAULT_WINDOW_WEEKS = 8;

export interface TimelineWindow {
  /** Inclusive start (Monday, UTC midnight) as ms. */
  start: number;
  /** Exclusive end as ms. */
  end: number;
  weeks: number;
}

export interface WeekBucket {
  start: number;
  /** `YYYY-MM-DD` of the week's Monday. */
  label: string;
  leftPct: number;
  widthPct: number;
}

export interface Bar {
  leftPct: number;
  widthPct: number;
}

function utcDay(ms: number): number {
  return Math.floor(ms / DAY_MS) * DAY_MS;
}

/** Monday 00:00 UTC of the week containing `ms`. */
export function startOfWeek(ms: number): number {
  const day = utcDay(ms);
  const dow = new Date(day).getUTCDay(); // 0 = Sunday
  return day - ((dow + 6) % 7) * DAY_MS;
}

export function parseDate(value: string): number {
  return value.length <= 10 ? Date.parse(`${value}T00:00:00Z`) : utcDay(Date.parse(value));
}

/** A window of `weeks` weeks starting at the week of `anchor`, shifted by `offsetWeeks`. */
export function makeWindow(anchor: number, offsetWeeks = 0, weeks = DEFAULT_WINDOW_WEEKS): TimelineWindow {
  const start = startOfWeek(anchor) + offsetWeeks * WEEK_DAYS * DAY_MS;
  return {start, end: start + weeks * WEEK_DAYS * DAY_MS, weeks};
}

export function weekBuckets(w: TimelineWindow): WeekBucket[] {
  return Array.from({length: w.weeks}, (_, i) => {
    const start = w.start + i * WEEK_DAYS * DAY_MS;
    return {
      start,
      label: new Date(start).toISOString().slice(0, 10),
      leftPct: (i / w.weeks) * 100,
      widthPct: 100 / w.weeks,
    };
  });
}

/**
 * Bar position for an inclusive `[from, to]` day range, clamped to the window.
 * Returns null when the range does not intersect the window.
 */
export function barFor(w: TimelineWindow, from: number, to: number): Bar | null {
  const a = utcDay(from);
  const b = utcDay(Math.max(from, to)) + DAY_MS;
  if (b <= w.start || a >= w.end) return null;
  const total = w.end - w.start;
  const left = Math.max(a, w.start);
  const right = Math.min(b, w.end);
  return {leftPct: ((left - w.start) / total) * 100, widthPct: ((right - left) / total) * 100};
}

export function splitScheduled<T extends {dueDate: string | null}>(
  tasks: T[],
): {scheduled: T[]; unscheduled: T[]} {
  const scheduled: T[] = [];
  const unscheduled: T[] = [];
  for (const task of tasks) (task.dueDate ? scheduled : unscheduled).push(task);
  scheduled.sort((x, y) => (x.dueDate ?? '').localeCompare(y.dueDate ?? ''));
  return {scheduled, unscheduled};
}
