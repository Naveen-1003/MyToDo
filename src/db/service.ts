import { toDayKey } from '@/logic/dates';
import { ACHIEVEMENTS, evaluateAchievements } from '@/logic/achievements';
import { questXp } from '@/logic/xp';
import { getItem, SHOP_ITEMS } from '@/logic/shop';
import * as repo from './repo';
import type { Db } from './types';

export type CompletionResult = {
  questId: string;
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  streak: number;
  newAchievements: string[];
  wasBoss: boolean;
  /** XP earned inside the new level, and the size of that level (for the level-up card). */
  xpIntoLevel: number;
  xpForLevel: number;
};

/**
 * Completes a quest, awarding XP and unlocking achievements.
 * Returns null if the quest is missing or was already completed (so double taps are harmless).
 */
export async function completeQuest(db: Db, id: string, now: number): Promise<CompletionResult | null> {
  const quest = await repo.getQuest(db, id);
  if (!quest || quest.completedAt !== null) return null;

  const today = toDayKey(new Date(now));
  const before = await repo.getStats(db, today);
  const xp = questXp(quest.rank, quest.subtasks.length, before.currentStreak);
  await repo.markCompleted(db, id, xp, now, today);

  const after = await repo.getStats(db, today);
  const unlocked = await repo.listUnlocked(db);
  const fresh = evaluateAchievements(after).filter((a) => !(a in unlocked));
  if (fresh.length) await repo.unlock(db, fresh, now);

  return {
    questId: id, xpGained: xp,
    levelBefore: before.level, levelAfter: after.level, leveledUp: after.level > before.level,
    streak: after.currentStreak, newAchievements: fresh, wasBoss: quest.subtasks.length > 0,
    xpIntoLevel: after.levelInfo.xpIntoLevel, xpForLevel: after.levelInfo.xpForLevel,
  };
}

export async function uncompleteQuest(db: Db, id: string, now: number): Promise<boolean> {
  const quest = await repo.getQuest(db, id);
  if (!quest || quest.completedAt === null) return false;
  await repo.markIncomplete(db, id, now);
  return true;
}

/** Every colourway is free. Returns false for an unknown id. */
export async function equip(db: Db, itemId: string, now: number): Promise<boolean> {
  if (!SHOP_ITEMS.some((i) => i.id === itemId)) return false;
  await repo.setSetting(db, 'equipped', getItem(itemId).id, now);
  return true;
}

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;
