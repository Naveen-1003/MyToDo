export const CATEGORIES = ['life', 'work', 'study', 'health', 'fun'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<Category, { label: string; icon: string }> = {
  life: { label: 'Life', icon: '🏠' },
  work: { label: 'Work', icon: '💼' },
  study: { label: 'Study', icon: '📚' },
  health: { label: 'Health', icon: '💪' },
  fun: { label: 'Fun', icon: '🎮' },
};

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}
