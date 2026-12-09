import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, useWindowDimensions } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import {
  Canvas, Circle, Group, Picture, RadialGradient, Skia, TileMode, PaintStyle, createPicture, useClock, vec,
} from '@shopify/react-native-skia';

/** One animated backdrop per tab. Each is a handful of GPU-drawn particles, so it costs almost nothing. */
export type AmbientKind = 'sakura' | 'stars' | 'aurora' | 'fireflies' | 'embers';

export type TouchValues = { x: SharedValue<number>; y: SharedValue<number>; a: SharedValue<number> };

const GLOW_R = 150;
const GLOW: Record<AmbientKind, string> = {
  sakura: '#FF7BB0', stars: '#22E4FF', aurora: '#8B5CF6', fireflies: '#3DFFA2', embers: '#FFC83D',
};
const COUNT: Record<AmbientKind, number> = { sakura: 22, stars: 72, aurora: 3, fireflies: 18, embers: 30 };

/** Seeded PRNG so every launch draws the same sky (and renders stay pure). */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Seed = { x: number; y: number; s: number; p: number; k: number };
function makeSeeds(n: number, seed: number): Seed[] {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => ({ x: r(), y: r(), s: r(), p: r() * Math.PI * 2, k: r() }));
}

/** Particles near a touch are nudged away from it, so your finger gently stirs the scene. */
function pushX(x: number, y: number, tx: number, ty: number, a: number) {
  'worklet';
  if (a < 0.01) return x;
  const dx = x - tx;
  const dy = y - ty;
  const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
  return d < 130 ? x + (dx / d) * (1 - d / 130) * 38 * a : x;
}
function pushY(x: number, y: number, tx: number, ty: number, a: number) {
  'worklet';
  if (a < 0.01) return y;
  const dx = x - tx;
  const dy = y - ty;
  const d = Math.sqrt(dx * dx + dy * dy) + 0.001;
  return d < 130 ? y + (dy / d) * (1 - d / 130) * 38 * a : y;
}

/** Pauses motion while the app is in the background. */
export function useAppActive() {
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

/** Honours the system "remove animations" accessibility setting. */
export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

export function AmbientBackground({ kind, touch }: { kind: AmbientKind; touch: TouchValues }) {
  const { width: W, height: H } = useWindowDimensions();
  const clock = useClock();

  const res = useMemo(() => {
    const c = (hex: string) => Skia.Color(hex);
    const fill = Skia.Paint();
    fill.setAntiAlias(true);
    const line = Skia.Paint();
    line.setAntiAlias(true);
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(2);
    return {
      seeds: makeSeeds(COUNT[kind], kind.length * 7919 + 13),
      fill,
      line,
      full: Skia.XYWHRect(0, 0, W, H),
      pinks: [c('#FF9EC7'), c('#FFC2DC'), c('#FF7BB0'), c('#FFD6E8')],
      whites: [c('#FFFFFF'), c('#BFEFFF'), c('#D9C8FF')],
      greens: [c('#B6FF7A'), c('#3DFFA2'), c('#FFE98A')],
      sparks: [c('#FFD36B'), c('#FFA24D'), c('#FF6B7A')],
      glowA: [c('#22E4FF40'), c('#8B5CF640'), c('#FF2E9330')],
      glowZero: [c('#22E4FF00'), c('#8B5CF600'), c('#FF2E9300')],
      white: c('#FFFFFF'),
    };
  }, [kind, W, H]);

  const picture = useDerivedValue(() => {
    const t = clock.value / 1000;
    const tx = touch.x.value;
    const ty = touch.y.value;
    const ta = touch.a.value;
    const { seeds, fill, line, full } = res;
    return createPicture((canvas) => {
      if (kind === 'sakura') {
        for (let i = 0; i < seeds.length; i++) {
          const q = seeds[i];
          const size = 5 + q.s * 7;
          const fall = 22 + q.s * 30;
          let y = ((q.y * H + t * fall) % (H + 40)) - 20;
          const sway = Math.sin(t * 0.7 + q.p) * 26 + Math.sin(t * 0.31 + q.p * 2) * 12;
          let x = ((((q.x * W + t * (8 + q.k * 10) + sway) % (W + 40)) + (W + 40)) % (W + 40)) - 20;
          const px = pushX(x, y, tx, ty, ta);
          y = pushY(x, y, tx, ty, ta);
          x = px;
          fill.setColor(res.pinks[i % 4]);
          fill.setAlphaf(0.5 + q.k * 0.35);
          canvas.save();
          canvas.translate(x, y);
          canvas.rotate(t * 40 * (q.k - 0.3) + q.p * 57, 0, 0);
          canvas.scale(0.62, 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + q.p)));
          canvas.drawCircle(0, 0, size, fill);
          canvas.restore();
        }
      } else if (kind === 'stars') {
        for (let i = 0; i < seeds.length; i++) {
          const q = seeds[i];
          const size = 0.6 + q.s * 1.6;
          let x = (((q.x * W - t * (3 + q.s * 10)) % W) + W) % W;
          let y = q.y * H + Math.sin(t * 0.2 + q.p) * 4;
          const px = pushX(x, y, tx, ty, ta);
          y = pushY(x, y, tx, ty, ta);
          x = px;
          const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.8 + q.k * 1.6) + q.p));
          fill.setColor(res.whites[i % 3]);
          fill.setAlphaf(twinkle * (0.45 + 0.55 * q.s));
          canvas.drawCircle(x, y, size, fill);
        }
        // a shooting star every few seconds
        const cycle = Math.floor(t / 9);
        const ph = (t % 9) / 4.5;
        if (ph < 1) {
          const sx = (((cycle * 7919) % 100) / 100) * W * 0.6 + W * 0.05;
          const sy = (((cycle * 104729) % 100) / 100) * H * 0.3 + 30;
          const x1 = sx + ph * W * 0.4;
          const y1 = sy + ph * H * 0.13;
          line.setColor(res.white);
          line.setAlphaf((1 - ph) * 0.85);
          canvas.drawLine(x1, y1, x1 - 80, y1 - 28, line);
        }
      } else if (kind === 'aurora') {
        for (let i = 0; i < 3; i++) {
          const q = seeds[i];
          const cx = W * (0.5 + 0.42 * Math.sin(t * (0.09 + i * 0.03) + q.p));
          const cy = H * (0.3 + 0.28 * Math.cos(t * (0.06 + i * 0.025) + q.p * 2) + i * 0.18);
          fill.setShader(Skia.Shader.MakeRadialGradient(
            Skia.Point(cx, cy), W * (0.8 + i * 0.1), [res.glowA[i], res.glowZero[i]], null, TileMode.Clamp,
          ));
          canvas.drawRect(full, fill);
          fill.setShader(null);
        }
      } else if (kind === 'fireflies') {
        for (let i = 0; i < seeds.length; i++) {
          const q = seeds[i];
          let x = (((q.x * W + Math.sin(t * (0.15 + q.k * 0.2) + q.p) * 60 + Math.sin(t * 0.07 + q.p * 3) * 40) % W) + W) % W;
          let y = q.y * H + Math.cos(t * (0.12 + q.s * 0.18) + q.p * 2) * 70;
          const px = pushX(x, y, tx, ty, ta);
          y = pushY(x, y, tx, ty, ta);
          x = px;
          const pulse = 0.5 + 0.5 * Math.sin(t * (0.8 + q.k) + q.p);
          fill.setColor(res.greens[i % 3]);
          fill.setAlphaf(0.05 + 0.05 * pulse);
          canvas.drawCircle(x, y, 22 + 14 * pulse, fill);
          fill.setAlphaf(0.1 + 0.1 * pulse);
          canvas.drawCircle(x, y, 12 + 8 * pulse, fill);
          fill.setAlphaf(0.55 + 0.4 * pulse);
          canvas.drawCircle(x, y, 2 + q.s, fill);
        }
      } else {
        for (let i = 0; i < seeds.length; i++) {
          const q = seeds[i];
          const rise = 18 + q.s * 40;
          let y = H + 15 - ((q.y * H + t * rise) % (H + 30));
          const progress = 1 - y / H;
          let x = q.x * W + Math.sin(t * 0.8 + q.p) * 18 + progress * (q.k - 0.5) * 80;
          const px = pushX(x, y, tx, ty, ta);
          y = pushY(x, y, tx, ty, ta);
          x = px;
          const fade = Math.max(0, Math.min(1, (H - y) / 90)) * Math.max(0, 1 - progress * 0.9);
          fill.setColor(res.sparks[i % 3]);
          fill.setAlphaf(0.2 * fade);
          canvas.drawCircle(x, y, 6 + q.s * 6, fill);
          fill.setAlphaf(fade);
          canvas.drawCircle(x, y, 1.8 + q.s * 2.4, fill);
        }
      }
    }, { x: 0, y: 0, width: W, height: H });
  });

  const center = useDerivedValue(() => vec(touch.x.value, touch.y.value));
  const glow = GLOW[kind];

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Picture picture={picture} />
      <Group opacity={touch.a}>
        <Circle cx={touch.x} cy={touch.y} r={GLOW_R}>
          <RadialGradient c={center} r={GLOW_R} colors={[`${glow}40`, `${glow}00`]} />
        </Circle>
      </Group>
    </Canvas>
  );
}
