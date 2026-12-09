let counter = 0;

/** Collision-resistant id without relying on crypto availability in React Native. */
export function newId(now: number = Date.now()): string {
  counter = (counter + 1) % 1_000_000;
  const rand = Math.floor(Math.random() * 0xffffffff).toString(36).padStart(6, '0');
  return `${now.toString(36)}-${counter.toString(36)}-${rand}`;
}
