/** Minimal colour maths for recolouring the companion from a single base colour. */

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function hexToRgb(hex: string): [number, number, number] {
  if (!isHexColor(hex)) throw new Error(`Invalid hex colour: ${String(hex)}`);
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

const toHex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

/** Mix `hex` toward white (amount > 0) or black (amount < 0). amount in -1..1. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const a = Math.max(-1, Math.min(1, amount));
  const target = a >= 0 ? 255 : 0;
  const t = Math.abs(a);
  return rgbToHex(r + (target - r) * t, g + (target - g) * t, b + (target - b) * t);
}

/** Palette used by the mascot rig: body, highlight ("lights") and shadow fur. */
export function companionPalette(main: string) {
  return { main: main.toUpperCase(), lights: shade(main, 0.45), shadow: shade(main, -0.28) };
}
