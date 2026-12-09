export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export type Rank = (typeof RANKS)[number];

export const RANK_XP: Record<Rank, number> = { E: 10, D: 20, C: 35, B: 55, A: 80, S: 120 };

export const RANK_LABEL: Record<Rank, string> = {
  E: 'Trivial',
  D: 'Easy',
  C: 'Normal',
  B: 'Hard',
  A: 'Elite',
  S: 'Legendary',
};

export function isRank(value: unknown): value is Rank {
  return typeof value === 'string' && (RANKS as readonly string[]).includes(value);
}

/** Total XP needed to *reach* `level` (level 1 = 0 XP). */
export function xpThreshold(level: number): number {
  const l = Math.max(1, Math.floor(level));
  return 50 * l * (l - 1);
}

export type LevelInfo = {
  level: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP span of the current level. */
  xpForLevel: number;
  /** 0..1 progress through the current level. */
  progress: number;
  totalXp: number;
};

export function levelFromXp(totalXp: number): LevelInfo {
  const total = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * total) / 50)) / 2));
  // Guard against floating point error at the boundaries.
  while (xpThreshold(level) > total) level--;
  while (xpThreshold(level + 1) <= total) level++;
  const start = xpThreshold(level);
  const span = xpThreshold(level + 1) - start;
  const into = total - start;
  return { level, xpIntoLevel: into, xpForLevel: span, progress: span > 0 ? into / span : 0, totalXp: total };
}

/** +5% XP per streak day, capped at +50%. */
export function streakMultiplier(streak: number): number {
  const s = Math.max(0, Math.floor(streak));
  return 1 + Math.min(s, 10) * 0.05;
}

/** Boss quests (those with sub-quests) pay +50%. */
export function questXp(rank: Rank, subtaskCount: number, streak: number): number {
  const base = RANK_XP[rank];
  const boss = subtaskCount > 0 ? 1.5 : 1;
  return Math.round(base * boss * streakMultiplier(streak));
}
