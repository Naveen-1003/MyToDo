import type { Quest } from '@/db/types';
import type { DayKey } from './dates';

export type TodayFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'nodate' | 'date';

export type QuestGroup = { key: string; title: string; quests: Quest[] };

const byDue = (a: Quest, b: Quest) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.createdAt - b.createdAt;

/** Every quest that is not completed yet. */
export const openQuests = (quests: readonly Quest[]) => quests.filter((q) => q.completedAt === null);

/**
 * Splits the open quests into the groups shown on the Today screen, for the chosen filter.
 * `date` is only used by the 'date' filter (an exact due date picked on the calendar).
 */
export function groupOpenQuests(quests: readonly Quest[], today: DayKey, filter: TodayFilter, date: DayKey | null): QuestGroup[] {
  const open = openQuests(quests);
  const overdue = open.filter((q) => q.dueDate !== null && q.dueDate < today).sort(byDue);
  const dueToday = open.filter((q) => q.dueDate === today).sort(byDue);
  const upcoming = open.filter((q) => q.dueDate !== null && q.dueDate > today).sort(byDue);
  const noDate = open.filter((q) => q.dueDate === null).sort(byDue);

  const all: QuestGroup[] = [
    { key: 'overdue', title: 'Overdue', quests: overdue },
    { key: 'today', title: "Today's quests", quests: dueToday },
    { key: 'upcoming', title: 'Upcoming', quests: upcoming },
    { key: 'nodate', title: 'Side quests', quests: noDate },
  ];
  switch (filter) {
    case 'today': return [all[1]!];
    case 'overdue': return [all[0]!];
    case 'upcoming': return [all[2]!];
    case 'nodate': return [all[3]!];
    case 'date': return [{ key: 'date', title: 'Due on that day', quests: open.filter((q) => q.dueDate === date).sort(byDue) }];
    default: return all.filter((g) => g.quests.length > 0);
  }
}
