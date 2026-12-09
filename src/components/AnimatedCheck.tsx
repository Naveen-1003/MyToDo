import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor, useAnimatedProps, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { alpha, colors } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LENGTH = 25;

export function AnimatedCheck({ checked, color = colors.cyan, size = 30, onPress, label }: {
  checked: boolean; color?: string; size?: number; onPress: () => void; label: string;
}) {
  const progress = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);
  const first = useSharedValue(true);

  useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, { duration: 300 });
    if (first.value) { first.value = false; return; }
    scale.value = withSequence(withSpring(checked ? 1.3 : 0.85, { damping: 8, stiffness: 300 }), withSpring(1, { damping: 10 }));
  }, [checked, progress, scale, first]);

  // Computed on the JS thread: normal functions (like alpha) cannot be called inside a worklet.
  const offColor = alpha(color, 0);
  const box = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    backgroundColor: interpolateColor(progress.value, [0, 1], [offColor, color]),
    shadowOpacity: progress.value * 0.9,
  }));
  const path = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LENGTH * (1 - progress.value) }));

  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label}>
      <Animated.View style={[styles.box, { width: size, height: size, borderColor: color, shadowColor: color }, box]}>
        <Svg width={size} height={size} viewBox="0 0 28 28">
          <AnimatedPath d="M7 14.5 L12.5 20 L21.5 8.5" stroke={colors.bg} strokeWidth={3.2} strokeLinecap="round"
            strokeLinejoin="round" fill="none" strokeDasharray={CHECK_LENGTH} animatedProps={path} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center', shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
});
