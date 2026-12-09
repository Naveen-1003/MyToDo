import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const COUNT = 14;

function Particle({ t, angle, distance, color, size }: { t: SharedValue<number>; angle: number; distance: number; color: string; size: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 1 - t.value,
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      { translateY: Math.sin(angle) * distance * t.value },
      { scale: 1 - t.value * 0.6 },
    ],
  }));
  return <Animated.View style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, style]} />;
}

/** Radial particle burst, replayed whenever `trigger` changes (ignored on first mount). */
export function Burst({ trigger, color, radius = 46 }: { trigger: number; color: string; radius?: number }) {
  const t = useSharedValue(0);
  const particles = useMemo(
    () => Array.from({ length: COUNT }, (_, i) => ({
      angle: (i / COUNT) * Math.PI * 2 + (i % 2) * 0.2,
      distance: radius * (0.7 + (i % 3) * 0.25),
      size: 4 + (i % 3) * 2,
    })),
    [radius],
  );
  useEffect(() => {
    if (trigger === 0) return;
    t.value = 0;
    t.value = withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
  }, [trigger, t]);
  return (
    <View pointerEvents="none" style={styles.wrap}>
      {particles.map((p, i) => <Particle key={i} t={t} color={color} {...p} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute' },
});
