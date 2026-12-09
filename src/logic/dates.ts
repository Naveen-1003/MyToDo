/** Local calendar-day helpers. A "day key" is a local date formatted YYYY-MM-DD. */

export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDayKey(date: Date): DayKey {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isValidDayKey(key: unknown): key is DayKey {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function parseDayKey(key: DayKey): Date {
  if (!isValidDayKey(key)) throw new Error(`Invalid day key: ${String(key)}`);
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = parseDayKey(key);
  // Using the Date constructor keeps this correct across DST changes.
  return toDayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

/** Whole days from `a` to `b` (positive if b is after a). */
export function diffDays(a: DayKey, b: DayKey): number {
  const da = parseDayKey(a);
  const db = parseDayKey(b);
  const utcA = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
  const utcB = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export type MonthCell = { key: DayKey; inMonth: boolean };

/**
 * A fixed 6-row month grid (42 cells) so the calendar never changes height.
 * `weekStartsOn`: 0 = Sunday, 1 = Monday.
 */
export function monthGrid(year: number, month0: number, weekStartsOn: 0 | 1 = 1): MonthCell[] {
  const first = new Date(year, month0, 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const cells: MonthCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month0, 1 - offset + i);
    cells.push({ key: toDayKey(d), inMonth: d.getMonth() === month0 });
  }
  return cells;
}

export function shiftMonth(year: number, month0: number, delta: number) {
  const d = new Date(year, month0 + delta, 1);
  return { year: d.getFullYear(), month0: d.getMonth() };
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const monthName = (month0: number) => MONTHS[month0] ?? '';

export function weekdayLabels(weekStartsOn: 0 | 1 = 1): string[] {
  const base = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return Array.from({ length: 7 }, (_, i) => base[(i + weekStartsOn) % 7]);
}

export function formatDayLabel(key: DayKey, today: DayKey): string {
  const diff = diffDays(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  const d = parseDayKey(key);
  return `${monthName(d.getMonth()).slice(0, 3)} ${d.getDate()}`;
}
