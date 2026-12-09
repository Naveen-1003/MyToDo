import {
  addDays, diffDays, formatDayLabel, isValidDayKey, monthGrid, parseDayKey, shiftMonth, toDayKey, weekdayLabels,
} from '@/logic/dates';
import { levelFromXp, questXp, streakMultiplier, xpThreshold } from '@/logic/xp';
import { computeStreak } from '@/logic/streak';
import { companionPalette, hexToRgb, isHexColor, shade } from '@/logic/colors';
import { ACHIEVEMENTS, evaluateAchievements, Stats } from '@/logic/achievements';
import { companionMood } from '@/logic/mood';
import { getItem, SHOP_ITEMS } from '@/logic/shop';

describe('dates', () => {
  it('formats and validates day keys', () => {
    expect(toDayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(isValidDayKey('2026-02-30')).toBe(false);
    expect(isValidDayKey('2026-02-28')).toBe(true);
    expect(isValidDayKey('nope')).toBe(false);
    expect(() => parseDayKey('2026-13-01')).toThrow();
  });
  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('diffs days', () => {
    expect(diffDays('2026-03-01', '2026-03-04')).toBe(3);
    expect(diffDays('2026-03-04', '2026-03-01')).toBe(-3);
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2); // DST-safe
  });
  it('builds a stable 42-cell month grid', () => {
    const g = monthGrid(2026, 11, 1); // Dec 2026, Dec 1 is Tuesday
    expect(g).toHaveLength(42);
    expect(g[0].key).toBe('2026-11-30');
    expect(g[0].inMonth).toBe(false);
    expect(g[1].key).toBe('2026-12-01');
    expect(g.filter((c) => c.inMonth)).toHaveLength(31);
    expect(monthGrid(2026, 1, 0)[0].key).toBe('2026-02-01'); // Feb 1 2026 is Sunday
  });
  it('shifts months with wrap', () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month0: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month0: 11 });
  });
  it('labels days and weekdays', () => {
    expect(formatDayLabel('2026-05-10', '2026-05-10')).toBe('Today');
    expect(formatDayLabel('2026-05-11', '2026-05-10')).toBe('Tomorrow');
    expect(formatDayLabel('2026-05-09', '2026-05-10')).toBe('Yesterday');
    expect(formatDayLabel('2026-05-20', '2026-05-10')).toBe('May 20');
    expect(weekdayLabels(1)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });
});

describe('xp & levels', () => {
  it('has consistent thresholds', () => {
    expect(xpThreshold(1)).toBe(0);
    expect(xpThreshold(2)).toBe(100);
    expect(xpThreshold(3)).toBe(300);
  });
  it('derives level from xp at every boundary', () => {
    for (let level = 1; level <= 60; level++) {
      const t = xpThreshold(level);
      expect(levelFromXp(t).level).toBe(level);
      if (t > 0) expect(levelFromXp(t - 1).level).toBe(level - 1);
    }
  });
  it('reports progress inside a level', () => {
    const info = levelFromXp(200);
    expect(info.level).toBe(2);
    expect(info.xpIntoLevel).toBe(100);
    expect(info.xpForLevel).toBe(200);
    expect(info.progress).toBeCloseTo(0.5);
  });
  it('handles junk input', () => {
    expect(levelFromXp(-5).level).toBe(1);
    expect(levelFromXp(NaN).level).toBe(1);
    expect(levelFromXp(Infinity).level).toBe(1);
  });
  it('pays bonus for bosses and streaks', () => {
    expect(questXp('E', 0, 0)).toBe(10);
    expect(questXp('S', 0, 0)).toBe(120);
    expect(questXp('C', 3, 0)).toBe(53); // 35*1.5 = 52.5 -> 53
    expect(streakMultiplier(100)).toBeCloseTo(1.5);
    expect(questXp('E', 0, 4)).toBe(12);
  });
});

describe('streak', () => {
  const today = '2026-06-10';
  it('is zero with no history', () => expect(computeStreak([], today)).toEqual({ current: 0, best: 0 }));
  it('counts a run ending today', () => {
    expect(computeStreak(['2026-06-08', '2026-06-09', '2026-06-10'], today)).toEqual({ current: 3, best: 3 });
  });
  it('keeps the streak alive through today when yesterday was active', () => {
    expect(computeStreak(['2026-06-08', '2026-06-09'], today).current).toBe(2);
  });
  it('resets after a missed day but remembers best', () => {
    expect(computeStreak(['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-08'], today)).toEqual({ current: 0, best: 3 });
  });
  it('ignores duplicates and ordering', () => {
    expect(computeStreak(['2026-06-10', '2026-06-09', '2026-06-10'], today).current).toBe(2);
  });
});

describe('colors', () => {
  it('validates and converts hex', () => {
    expect(isHexColor('#FFAA00')).toBe(true);
    expect(isHexColor('FFAA00')).toBe(false);
    expect(hexToRgb('#0A0B0C')).toEqual([10, 11, 12]);
    expect(() => hexToRgb('red')).toThrow();
  });
  it('shades toward white and black', () => {
    expect(shade('#808080', 1)).toBe('#FFFFFF');
    expect(shade('#808080', -1)).toBe('#000000');
    expect(shade('#808080', 0)).toBe('#808080');
  });
  it('builds a palette', () => {
    const p = companionPalette('#c675fc');
    expect(p.main).toBe('#C675FC');
    expect(p.lights).not.toBe(p.main);
    expect(p.shadow).not.toBe(p.main);
  });
});

describe('achievements', () => {
  const base: Stats = {
    totalXp: 0, level: 1, completedCount: 0, currentStreak: 0, bestStreak: 0,
    sRankCount: 0, bossCount: 0, noteCount: 0, completedToday: 0,
  };
  it('unlocks nothing for a fresh profile', () => expect(evaluateAchievements(base)).toEqual([]));
  it('unlocks by thresholds', () => {
    const ids = evaluateAchievements({ ...base, completedCount: 10, bestStreak: 3, level: 5, sRankCount: 1 });
    expect(ids).toEqual(expect.arrayContaining(['first-blood', 'adventurer', 'on-fire', 'power-up', 'legend']));
    expect(ids).not.toContain('veteran');
  });
  it('has unique ids', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe('mood & shop', () => {
  it('derives mood', () => {
    expect(companionMood(null, 0, '2026-06-10')).toBe('calm');
    expect(companionMood('2026-06-10', 1, '2026-06-10')).toBe('happy');
    expect(companionMood('2026-06-10', 3, '2026-06-10')).toBe('hyped');
    expect(companionMood('2026-06-09', 0, '2026-06-10')).toBe('calm');
    expect(companionMood('2026-06-07', 0, '2026-06-10')).toBe('sleepy');
  });
  it('looks default to the first colour and have unique ids', () => {
    expect(getItem('missing').id).toBe(SHOP_ITEMS[0].id);
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length);
    expect(SHOP_ITEMS.every((i) => isHexColor(i.color))).toBe(true);
  });
});
