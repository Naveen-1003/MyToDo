import { addDays, DayKey } from './dates';

export type StreakInfo = { current: number; best: number };

/**
 * A streak is a run of consecutive local days with at least one completed quest.
 * The current streak stays alive through "today" even if nothing is done yet, as
 * long as yesterday was active; it resets once a whole day has been missed.
 */
export function computeStreak(completionDays: Iterable<DayKey>, today: DayKey): StreakInfo {
  const days = Array.from(new Set(completionDays)).sort();
  if (days.length === 0) return { current: 0, best: 0 };

  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = addDays(days[i - 1], 1) === days[i] ? run + 1 : 1;
    if (run > best) best = run;
  }

  const set = new Set(days);
  const anchor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  let cursor = anchor;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best: Math.max(best, current) };
}
