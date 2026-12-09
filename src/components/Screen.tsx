import React, { ReactNode } from 'react';
import { GestureResponderEvent, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { NeonBackground } from './NeonBackground';
import { AmbientBackground, useAppActive, useReduceMotion, type AmbientKind } from './AmbientBackground';
import { colors } from '@/theme';

/**
 * Screen shell: neon backdrop + safe-area top padding. `bottomInset` clears the floating tab bar.
 * `ambient` adds that tab's animated particles; they only run while the screen is visible and the app is open,
 * and they react to touches anywhere on the screen (including over the content).
 */
export function Screen({ children, style, bottomInset = 0, ambient }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; bottomInset?: number; ambient?: AmbientKind;
}) {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const active = useAppActive();
  const reduce = useReduceMotion();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const ta = useSharedValue(0);

  const down = (e: GestureResponderEvent) => {
    tx.set(e.nativeEvent.pageX);
    ty.set(e.nativeEvent.pageY);
    ta.set(withTiming(1, { duration: 140 }));
  };
  const move = (e: GestureResponderEvent) => {
    tx.set(e.nativeEvent.pageX);
    ty.set(e.nativeEvent.pageY);
  };
  const up = () => { ta.set(withTiming(0, { duration: 600 })); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}>
      <NeonBackground />
      {ambient && focused && active && !reduce && <AmbientBackground kind={ambient} touch={{ x: tx, y: ty, a: ta }} />}
      <View style={[{ flex: 1, paddingTop: insets.top + 8, paddingBottom: bottomInset }, style]}>{children}</View>
    </View>
  );
}
