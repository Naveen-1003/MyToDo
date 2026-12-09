import React, { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { alpha, colors, radius } from '@/theme';

/**
 * Glowing card. Translucent by default so the animated backdrop shows through; `solid` makes it opaque
 * (for cards whose artwork fades into the card colour). No elevation: Android draws that shadow *through*
 * translucent fills, which showed as dark rectangles.
 */
export function GlowCard({ children, glow = colors.cyan, style, solid = false }: {
  children: ReactNode; glow?: string; style?: StyleProp<ViewStyle>; solid?: boolean;
}) {
  return (
    <View style={[styles.card, { borderColor: alpha(glow, 0.45), backgroundColor: solid ? colors.card : alpha(colors.card, 0.78) }, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
  },
});
