import { DayKey, diffDays } from './dates';

export type Mood = 'hyped' | 'happy' | 'calm' | 'sleepy';

export const MOOD_LINES: Record<Mood, string[]> = {
  hyped: ['Combo! Keep going!', "You're on a roll!", 'Unstoppable today!'],
  happy: ['Nice work, hero.', 'Quest cleared. XP secured.', 'Proud of you!'],
  calm: ['Ready when you are.', 'Pick a quest, hero.', 'Today is a fresh map.'],
  sleepy: ["I've been waiting... zzz", 'Wake me with a quest?', 'Long time no see, hero.'],
};

/** The companion's mood follows how recently — and how much — you have completed. */
export function companionMood(lastCompletionDay: DayKey | null, completedToday: number, today: DayKey): Mood {
  if (completedToday >= 3) return 'hyped';
  if (completedToday >= 1) return 'happy';
  if (!lastCompletionDay) return 'calm';
  return diffDays(lastCompletionDay, today) >= 2 ? 'sleepy' : 'calm';
}

export function pickLine(mood: Mood, seed: number): string {
  const lines = MOOD_LINES[mood];
  return lines[Math.abs(Math.floor(seed)) % lines.length];
}
