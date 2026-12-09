import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors } from '@/theme';

const PALETTE = [colors.cyan, colors.magenta, colors.gold, colors.green, colors.violet, '#FFFFFF'];
const COUNT = 46;
const DURATION = 3200;

/** Small deterministic PRNG (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

type PieceSpec = { x: number; size: number; sway: number; spin: number; delay: number; color: string; round: boolean };

function Piece({ t, spec, height }: { t: SharedValue<number>; spec: PieceSpec; height: number }) {
  const style = useAnimatedStyle(() => {
    // Each piece starts at its own delay and then falls for the rest of the animation.
    const p = Math.max(0, Math.min(1, (t.value - spec.delay) / (1 - spec.delay)));
    return {
      opacity: p === 0 ? 0 : p > 0.85 ? (1 - p) / 0.15 : 1,
      transform: [
        { translateX: spec.x + Math.sin(p * 9) * spec.sway },
        { translateY: -30 + p * (height + 60) },
        { rotate: `${p * spec.spin}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { width: spec.size, height: spec.round ? spec.size : spec.size * 1.6, backgroundColor: spec.color, borderRadius: spec.round ? spec.size / 2 : 2 },
        style,
      ]}
    />
  );
}

/** Native confetti rain (replaces a Rive file that turned out to be a full mock dialog, not just confetti). */
export function Confetti({ trigger }: { trigger: number }) {
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(0);
  // Seeded (not Math.random) so rendering stays pure; each reward gets its own pattern via `trigger`.
  const pieces = useMemo<PieceSpec[]>(() => {
    const rand = seeded(trigger * 7919 + 13);
    return Array.from({ length: COUNT }, (_, i) => ({
      x: rand() * (width - 12),
      size: 6 + rand() * 7,
      sway: 10 + rand() * 26,
      spin: (rand() < 0.5 ? -1 : 1) * (360 + rand() * 720),
      delay: rand() * 0.35,
      color: PALETTE[i % PALETTE.length],
      round: i % 3 === 0,
    }));
  }, [width, trigger]);

  useEffect(() => {
    t.value = 0;
    t.value = withTiming(1, { duration: DURATION, easing: Easing.linear });
  }, [trigger, t]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((spec, i) => <Piece key={i} t={t} spec={spec} height={height} />)}
    </View>
  );
}

const styles = StyleSheet.create({ piece: { position: 'absolute', top: 0, left: 0 } });
