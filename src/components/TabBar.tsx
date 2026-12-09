import React, { ComponentProps, useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Tabs } from 'expo-router';
import { Txt } from './Txt';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export const TAB_BAR_HEIGHT = 72;

const LABELS: Record<string, string> = { index: 'Today', quests: 'Quests', calendar: 'Calendar', notes: 'Notes', hero: 'Hero' };

function Icon({ name, color }: { name: string; color: string }) {
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {name === 'index' && (<><Circle cx={12} cy={12} r={8} {...p} /><Circle cx={12} cy={12} r={3} {...p} /><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" {...p} /></>)}
      {name === 'quests' && (<><Path d="M8 6h12M8 12h12M8 18h12" {...p} /><Path d="M3.5 6l1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2" {...p} /></>)}
      {name === 'calendar' && (<><Rect x={3.5} y={5} width={17} height={15} rx={3} {...p} /><Path d="M3.5 10h17M8 3v4M16 3v4" {...p} /></>)}
      {name === 'notes' && (<><Path d="M6 3h8l5 5v13H6z" {...p} /><Path d="M14 3v5h5M9 13h7M9 17h5" {...p} /></>)}
      {name === 'hero' && (<Path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.500-7-5-7-10V6z" {...p} />)}
    </Svg>
  );
}

function TabItem({ name, focused, onPress, onLongPress }: { name: string; focused: boolean; onPress: () => void; onLongPress: () => void }) {
  const lift = useSharedValue(focused ? 1 : 0);
  useEffect(() => { lift.value = withSpring(focused ? 1 : 0, { damping: 12, stiffness: 180 }); }, [focused, lift]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * lift.value }, { scale: 1 + lift.value * 0.12 }] }));
  const color = focused ? colors.cyan : colors.muted;
  return (
    <Pressable style={styles.item} onPress={onPress} onLongPress={onLongPress} accessibilityRole="tab"
      accessibilityState={{ selected: focused }} accessibilityLabel={LABELS[name] ?? name}>
      <Animated.View style={[styles.iconWrap, style]}>
        <Icon name={name} color={color} />
      </Animated.View>
      <Txt variant="label" color={color} style={{ fontSize: 10, opacity: focused ? 1 : 0.8 }}>{LABELS[name] ?? name}</Txt>
    </Pressable>
  );
}

export function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const count = state.routes.length;
  const slot = width / count;
  const x = useSharedValue(0);

  useEffect(() => { x.value = withSpring(state.index * slot, { damping: 15, stiffness: 160 }); }, [state.index, slot, x]);
  const glow = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <Animated.View style={[styles.glow, { width: slot }, glow]} />}
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const press = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) { fx.tap(); navigateToTab(route.key); }
          };
          return <TabItem key={route.key} name={route.name} focused={focused}
            onPress={press} onLongPress={() => { emitter.emit({ type: 'tabLongPress', target: route.key }); }} />;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14 },
  bar: {
    height: TAB_BAR_HEIGHT - 8, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
    borderRadius: radius.lg, borderWidth: 1, borderColor: alpha(colors.cyan, 0.35), shadowColor: colors.cyan, shadowOpacity: 0.3, shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 }, elevation: 14, overflow: 'hidden',
  },
  glow: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: alpha(colors.cyan, 0.1), borderBottomWidth: 2, borderBottomColor: colors.cyan },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: '100%' },
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
});
