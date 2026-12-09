import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Canvas, Rect, RadialGradient, vec } from '@shopify/react-native-skia';
import { colors } from '@/theme';

/** Static GPU-drawn backdrop: deep navy with magenta and cyan glows. Costs nothing per frame. */
export function NeonBackground() {
  const { width, height } = useWindowDimensions();
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height} color={colors.bg} />
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(width * 0.95, height * 0.02)} r={width * 1.05} colors={['#8B5CF638', '#8B5CF600']} />
      </Rect>
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(width * 0.02, height * 0.98)} r={width * 1.1} colors={['#22E4FF26', '#22E4FF00']} />
      </Rect>
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={vec(width * 0.5, height * 0.55)} r={width * 0.8} colors={['#FF2E9314', '#FF2E9300']} />
      </Rect>
    </Canvas>
  );
}
