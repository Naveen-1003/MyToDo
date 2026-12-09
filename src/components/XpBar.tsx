import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { alpha, colors } from '@/theme';

/** Glowing progress bar with a sweeping shimmer. `progress` is 0..1. */
export function XpBar({ progress, color = colors.cyan, height = 12 }: { progress: number; color?: string; height?: number }) {
  const p = useSharedValue(0);
  const sweep = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  useEffect(() => { p.value = withTiming(clamped, { duration: 700, easing: Easing.out(Easing.cubic) }); }, [clamped, p]);
  useEffect(() => {
    sweep.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.quad) }), -1, false);
  }, [sweep]);

  const fill = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: -40 + sweep.value * 360 }] }));

  return (
    <View style={[styles.track, { height, borderRadius: height / 2, borderColor: alpha(color, 0.4) }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color, shadowColor: color, borderRadius: height / 2 }, fill]}>
        <Animated.View style={[styles.shine, shine]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { backgroundColor: alpha('#000000', 0.35), borderWidth: 1, overflow: 'hidden' },
  fill: { height: '100%', overflow: 'hidden', shadowOpacity: 0.9, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  shine: { position: 'absolute', top: 0, bottom: 0, width: 36, backgroundColor: '#FFFFFF55', transform: [{ skewX: '-20deg' }] },
});
