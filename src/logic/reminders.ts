import type { Quest } from '@/db/types';
import { addDays, DayKey, parseDayKey } from './dates';

/** Reminder preferences. Times are minutes after local midnight. */
export type ReminderPrefs = { enabled: boolean; streakAt: number; dueAt: number };

export const DEFAULT_PREFS: ReminderPrefs = { enabled: true, streakAt: 20 * 60, dueAt: 9 * 60 };

export type PlannedReminder = {
  /** Stable key so identical plans are recognisable. */
  key: string;
  title: string;
  body: string;
  at: Date;
};

/** How many days ahead we pre-schedule. The plan is rebuilt whenever the app opens or data changes. */
export const HORIZON_DAYS = 3;
const MAX_TITLES = 3;

export const clampMinutes = (m: number) => Math.min(23 * 60 + 30, Math.max(0, Math.round(m / 30) * 30));

export function formatMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

function at(day: DayKey, minutes: number): Date {
  const d = parseDayKey(day);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export type PlanInput = {
  now: Date;
  today: DayKey;
  quests: readonly Quest[];
  currentStreak: number;
  completedToday: number;
  prefs: ReminderPrefs;
};

/**
 * Works out every notification worth scheduling right now. Pure: nothing here touches the device.
 * - Streak nudge: only today, only if there is a streak to lose and nothing has been cleared yet.
 * - Daily check-in: the following days, at the same time, so a missed day still gets a nudge.
 * - Due reminder: one per due date (listing the quests), at the due time, for quests still open.
 */
export function planReminders({ now, today, quests, currentStreak, completedToday, prefs }: PlanInput): PlannedReminder[] {
  if (!prefs.enabled) return [];
  const out: PlannedReminder[] = [];
  const future = (d: Date) => d.getTime() > now.getTime() + 5_000;

  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(today, i);
    const when = at(day, prefs.streakAt);
    if (!future(when)) continue;
    if (i === 0) {
      if (completedToday > 0 || currentStreak === 0) continue;
      out.push({
        key: `streak:${day}`,
        title: `🔥 ${currentStreak}-day streak at risk`,
        body: 'Clear one quest before midnight to keep it alive.',
        at: when,
      });
    } else {
      out.push({
        key: `daily:${day}`,
        title: '⚔️ Your quest log awaits',
        body: 'Clear a quest today and keep your streak going.',
        at: when,
      });
    }
  }

  const byDay = new Map<DayKey, string[]>();
  for (const q of quests) {
    if (q.completedAt !== null || !q.dueDate || q.dueDate < today) continue;
    byDay.set(q.dueDate, [...(byDay.get(q.dueDate) ?? []), q.title.trim() || 'Untitled quest']);
  }
  for (const [day, titles] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const when = at(day, prefs.dueAt);
    if (!future(when)) continue;
    const shown = titles.slice(0, MAX_TITLES).join(' · ');
    const extra = titles.length > MAX_TITLES ? ` +${titles.length - MAX_TITLES} more` : '';
    out.push({
      key: `due:${day}`,
      title: `📜 ${titles.length} ${plural(titles.length, 'quest', 'quests')} due today`,
      body: `${shown}${extra}`,
      at: when,
    });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
