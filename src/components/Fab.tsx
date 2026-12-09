import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme';
import * as fx from '@/lib/haptics';

/** Floating action button with a slow breathing glow. */
export function Fab({ onPress, label, bottom = 110 }: { onPress: () => void; label: string; bottom?: number }) {
  const glow = useSharedValue(0);
  const press = useSharedValue(1);
  useEffect(() => {
    glow.set(withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) })), -1));
  }, [glow]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: press.value }], shadowOpacity: 0.45 + glow.value * 0.5, shadowRadius: 10 + glow.value * 12 }));
  return (
    <Animated.View style={[styles.fab, { bottom }, style]}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={label}
        onPressIn={() => { press.set(withSpring(0.9)); }}
        onPressOut={() => { press.set(withSpring(1)); }}
        onPress={() => { fx.tap(); onPress(); }}
        style={styles.press}
      >
        <Svg width={28} height={28} viewBox="0 0 24 24"><Path d="M12 5v14M5 12h14" stroke={colors.bg} strokeWidth={3} strokeLinecap="round" /></Svg>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', right: 20, width: 62, height: 62, borderRadius: 31, backgroundColor: colors.cyan, shadowColor: colors.cyan, shadowOffset: { width: 0, height: 0 }, elevation: 12 },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
