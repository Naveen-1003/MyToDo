import type { Rank } from '@/logic/xp';

export const colors = {
  bg: '#07070F',
  surface: '#0E0E1F',
  card: '#14142B',
  cardHi: '#1B1B3A',
  border: '#2A2A55',
  text: '#EAF0FF',
  muted: '#8A93B8',
  faint: '#575F85',
  cyan: '#22E4FF',
  magenta: '#FF2E93',
  violet: '#8B5CF6',
  gold: '#FFC83D',
  green: '#3DFFA2',
  red: '#FF4D5E',
} as const;

export const rankColor: Record<Rank, string> = {
  E: '#7F8AB5',
  D: '#3DFFA2',
  C: '#22E4FF',
  B: '#8B5CF6',
  A: '#FF2E93',
  S: '#FFC83D',
};

export const fonts = {
  display: 'Orbitron_700Bold',
  displayBlack: 'Orbitron_900Black',
  body: 'Rajdhani_500Medium',
  bodySemi: 'Rajdhani_600SemiBold',
  bodyBold: 'Rajdhani_700Bold',
} as const;

export const NOTE_COLORS = ['#22E4FF', '#FF2E93', '#8B5CF6', '#FFC83D', '#3DFFA2', '#FF7A45'] as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

/** Appends a 2-digit hex alpha to a #RRGGBB colour. */
export function alpha(hex: string, a: number): string {
  const v = Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
  return `${hex}${v}`;
}
