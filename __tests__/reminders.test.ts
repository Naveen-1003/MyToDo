import { clampMinutes, DEFAULT_PREFS, formatMinutes, planReminders, PlanInput } from '@/logic/reminders';
import type { Quest } from '@/db/types';

const quest = (over: Partial<Quest>): Quest => ({
  id: 'q', title: 'Quest', details: '', rank: 'E', category: 'life', dueDate: null, completedAt: null,
  completedDay: null, xpAwarded: 0, createdAt: 0, updatedAt: 0, subtasks: [], ...over,
});
const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  now: new Date(2026, 11, 9, 10, 0), today: '2026-12-09', quests: [], currentStreak: 3, completedToday: 0,
  prefs: DEFAULT_PREFS, ...over,
});
const stamp = (d: Date) => `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;

describe('planReminders', () => {
  it('warns about the streak tonight, then nudges on the next days', () => {
    const plan = planReminders(base());
    expect(plan.map((p) => p.key)).toEqual(['streak:2026-12-09', 'daily:2026-12-10', 'daily:2026-12-11']);
    expect(plan[0].title).toContain('3-day streak');
    expect(stamp(plan[0].at)).toBe('12/9 20:00');
  });

  it('skips tonight once something is cleared or when there is no streak to lose', () => {
    expect(planReminders(base({ completedToday: 1 })).map((p) => p.key)).toEqual(['daily:2026-12-10', 'daily:2026-12-11']);
    expect(planReminders(base({ currentStreak: 0 })).map((p) => p.key)).toEqual(['daily:2026-12-10', 'daily:2026-12-11']);
  });

  it('never schedules a time that has already passed', () => {
    const plan = planReminders(base({ now: new Date(2026, 11, 9, 21, 0) }));
    expect(plan.map((p) => p.key)).toEqual(['daily:2026-12-10', 'daily:2026-12-11']);
  });

  it('groups open quests by due date, ignoring done, undated and overdue ones', () => {
    const plan = planReminders(base({
      currentStreak: 0,
      quests: [
        quest({ id: '1', title: 'A', dueDate: '2026-12-12' }),
        quest({ id: '2', title: 'B', dueDate: '2026-12-12' }),
        quest({ id: '3', title: 'Done', dueDate: '2026-12-12', completedAt: 5 }),
        quest({ id: '4', title: 'No date' }),
        quest({ id: '5', title: 'Late', dueDate: '2026-12-01' }),
      ],
    }));
    const due = plan.filter((p) => p.key.startsWith('due:'));
    expect(due).toHaveLength(1);
    expect(due[0].title).toBe('📜 2 quests due today');
    expect(due[0].body).toBe('A · B');
    expect(stamp(due[0].at)).toBe('12/12 9:00');
  });

  it('shortens long lists and uses the singular for one quest', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((t, i) => quest({ id: String(i), title: t, dueDate: '2026-12-15' }));
    expect(planReminders(base({ currentStreak: 0, quests: many })).find((p) => p.key === 'due:2026-12-15')?.body).toBe('a · b · c +2 more');
    expect(planReminders(base({ quests: [quest({ dueDate: '2026-12-15' })] })).find((p) => p.key === 'due:2026-12-15')?.title).toContain('1 quest due');
  });

  it('a quest due today still reminds if the due time is ahead, and not if it has passed', () => {
    const q = [quest({ dueDate: '2026-12-09' })];
    expect(planReminders(base({ quests: q, now: new Date(2026, 11, 9, 8, 0) })).some((p) => p.key === 'due:2026-12-09')).toBe(true);
    expect(planReminders(base({ quests: q })).some((p) => p.key === 'due:2026-12-09')).toBe(false);
  });

  it('plans nothing when reminders are off', () => {
    expect(planReminders(base({ prefs: { ...DEFAULT_PREFS, enabled: false }, quests: [quest({ dueDate: '2026-12-12' })] }))).toEqual([]);
  });

  it('returns reminders in time order', () => {
    const plan = planReminders(base({ quests: [quest({ dueDate: '2026-12-10' })] }));
    const times = plan.map((p) => p.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe('time helpers', () => {
  it('snaps to half hours within the day', () => {
    expect(clampMinutes(-40)).toBe(0);
    expect(clampMinutes(20 * 60 + 14)).toBe(20 * 60);
    expect(clampMinutes(20 * 60 + 16)).toBe(20 * 60 + 30);
    expect(clampMinutes(24 * 60)).toBe(23 * 60 + 30);
  });
  it('formats 12-hour time', () => {
    expect(formatMinutes(0)).toBe('12:00 AM');
    expect(formatMinutes(9 * 60 + 30)).toBe('9:30 AM');
    expect(formatMinutes(12 * 60)).toBe('12:00 PM');
    expect(formatMinutes(20 * 60)).toBe('8:00 PM');
  });
});
