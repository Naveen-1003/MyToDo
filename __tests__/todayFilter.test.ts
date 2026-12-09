import type { Quest } from '@/db/types';
import { groupOpenQuests } from '@/logic/todayFilter';

const T = '2026-12-09';
let n = 0;
const quest = (over: Partial<Quest>): Quest => ({
  id: `q${++n}`, title: 't', details: '', rank: 'E', category: 'life', dueDate: null, completedAt: null,
  completedDay: null, xpAwarded: 0, createdAt: n, updatedAt: n, subtasks: [], ...over,
});
const ids = (g: { quests: Quest[] }[]) => g.flatMap((x) => x.quests.map((q) => q.id));

describe('groupOpenQuests', () => {
  const overdue = quest({ dueDate: '2026-12-01' });
  const today = quest({ dueDate: T });
  const later = quest({ dueDate: '2026-12-20' });
  const side = quest({});
  const done = quest({ dueDate: T, completedAt: 1, completedDay: T });
  const all = [side, later, today, overdue, done];

  it('all: every open quest, grouped overdue → today → upcoming → side quests', () => {
    const g = groupOpenQuests(all, T, 'all', null);
    expect(g.map((x) => x.key)).toEqual(['overdue', 'today', 'upcoming', 'nodate']);
    expect(ids(g)).toEqual([overdue.id, today.id, later.id, side.id]);
  });
  it('never includes completed quests', () => {
    for (const f of ['all', 'today', 'overdue', 'upcoming', 'nodate'] as const) {
      expect(ids(groupOpenQuests(all, T, f, null))).not.toContain(done.id);
    }
  });
  it('single filters pick exactly their quests', () => {
    expect(ids(groupOpenQuests(all, T, 'today', null))).toEqual([today.id]);
    expect(ids(groupOpenQuests(all, T, 'overdue', null))).toEqual([overdue.id]);
    expect(ids(groupOpenQuests(all, T, 'upcoming', null))).toEqual([later.id]);
    expect(ids(groupOpenQuests(all, T, 'nodate', null))).toEqual([side.id]);
  });
  it('date filter matches the picked day only', () => {
    expect(ids(groupOpenQuests(all, T, 'date', '2026-12-20'))).toEqual([later.id]);
    expect(ids(groupOpenQuests(all, T, 'date', '2026-12-25'))).toEqual([]);
  });
});
