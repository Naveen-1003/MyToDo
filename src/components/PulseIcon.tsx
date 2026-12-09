import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

/** A gently pulsing emoji, used where a warning needs attention without a heavy animation. */
export function PulseIcon({ glyph, size = 32 }: { glyph: string; size?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withSequence(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 700, easing: Easing.inOut(Easing.quad) })), -1));
  }, [t]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + t.get() * 0.18 }], opacity: 0.75 + t.get() * 0.25 }));
  return (
    <View style={{ width: size + 12, height: size + 12, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.Text style={[{ fontSize: size }, style]}>{glyph}</Animated.Text>
    </View>
  );
}
