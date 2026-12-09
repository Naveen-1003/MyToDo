export type ShopItem = { id: string; name: string; color: string; blurb: string; kind: 'color' };

/** Companion colourways. Everything here is free and available from the start. */
export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'violet', name: 'Void Violet', color: '#C675FC', blurb: 'The original shade.', kind: 'color' },
  { id: 'cyan', name: 'Neon Cyan', color: '#22E4FF', blurb: 'Electric and cold.', kind: 'color' },
  { id: 'sakura', name: 'Sakura Pink', color: '#FF7EB6', blurb: 'Petals in the wind.', kind: 'color' },
  { id: 'solar', name: 'Solar Gold', color: '#FFC83D', blurb: 'Radiant and loud.', kind: 'color' },
  { id: 'toxic', name: 'Toxic Lime', color: '#8CFF4D', blurb: 'Glows in the dark.', kind: 'color' },
  { id: 'crimson', name: 'Crimson Blade', color: '#FF4D5E', blurb: 'Sharp. Dangerous.', kind: 'color' },
];

export const ALL_ITEMS: readonly ShopItem[] = SHOP_ITEMS;

export const DEFAULT_ITEM_ID = 'violet';

export function getItem(id: string | null | undefined): ShopItem {
  return SHOP_ITEMS.find((i) => i.id === id) ?? SHOP_ITEMS[0]; // colour items only
}
