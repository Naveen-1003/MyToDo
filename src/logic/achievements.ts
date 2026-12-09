export type Stats = {
  totalXp: number;
  level: number;
  completedCount: number;
  currentStreak: number;
  bestStreak: number;
  sRankCount: number;
  bossCount: number;
  noteCount: number;
  completedToday: number;
};

export type AchievementDef = {
  id: string;
  title: string;
  description: string;
  icon: string;
  test: (s: Stats) => boolean;
};

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-blood', title: 'First Blood', description: 'Complete your first quest.', icon: '⚔️', test: (s) => s.completedCount >= 1 },
  { id: 'adventurer', title: 'Adventurer', description: 'Complete 10 quests.', icon: '🗡️', test: (s) => s.completedCount >= 10 },
  { id: 'veteran', title: 'Veteran', description: 'Complete 50 quests.', icon: '🛡️', test: (s) => s.completedCount >= 50 },
  { id: 'centurion', title: 'Centurion', description: 'Complete 100 quests.', icon: '👑', test: (s) => s.completedCount >= 100 },
  { id: 'on-fire', title: 'On Fire', description: 'Reach a 3-day streak.', icon: '🔥', test: (s) => s.bestStreak >= 3 },
  { id: 'unbroken', title: 'Unbroken', description: 'Reach a 7-day streak.', icon: '☄️', test: (s) => s.bestStreak >= 7 },
  { id: 'iron-will', title: 'Iron Will', description: 'Reach a 30-day streak.', icon: '🌋', test: (s) => s.bestStreak >= 30 },
  { id: 'power-up', title: 'Power Up', description: 'Reach level 5.', icon: '⚡', test: (s) => s.level >= 5 },
  { id: 'ascended', title: 'Ascended', description: 'Reach level 10.', icon: '🌟', test: (s) => s.level >= 10 },
  { id: 'legend', title: 'Legendary', description: 'Clear an S-rank quest.', icon: '💎', test: (s) => s.sRankCount >= 1 },
  { id: 'boss-slayer', title: 'Boss Slayer', description: 'Defeat a boss quest with sub-quests.', icon: '🐉', test: (s) => s.bossCount >= 1 },
  { id: 'scribe', title: 'Scribe', description: 'Write 5 notes.', icon: '📜', test: (s) => s.noteCount >= 5 },
  { id: 'combo', title: 'Combo Master', description: 'Complete 5 quests in a single day.', icon: '💥', test: (s) => s.completedToday >= 5 },
];

export function evaluateAchievements(stats: Stats): string[] {
  return ACHIEVEMENTS.filter((a) => a.test(stats)).map((a) => a.id);
}

export function getAchievement(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
