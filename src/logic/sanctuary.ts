/** One new fish for every this-many cleared quests. */
export const QUESTS_PER_FISH = 5;
export const MAX_FISH = 5;

/** The school grows with your cleared quests: 1 fish to start, +1 per 5 cleared, up to 5. */
export function fishForCleared(cleared: number): number {
  const n = Number.isFinite(cleared) ? Math.max(0, Math.floor(cleared)) : 0;
  return Math.min(MAX_FISH, 1 + Math.floor(n / QUESTS_PER_FISH));
}

/** Total cleared quests at which the next fish joins, or null once the tank is full. */
export function nextFishAt(cleared: number): number | null {
  const fish = fishForCleared(cleared);
  return fish >= MAX_FISH ? null : fish * QUESTS_PER_FISH;
}
