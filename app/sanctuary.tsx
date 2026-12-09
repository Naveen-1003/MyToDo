import React, { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { AquariumScene } from '@/rive/scenes';
import { useApp } from '@/store/useApp';
import { fishForCleared, nextFishAt } from '@/logic/sanctuary';
import { getItem } from '@/logic/shop';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

/** A cosy fish tank, just for fun: more fish as you clear quests, fed by tapping. Fish never go hungry. */
export default function Sanctuary() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const stats = useApp((s) => s.stats);
  const equipped = useApp((s) => s.equipped);
  const [feeds, setFeeds] = useState(0);

  if (!stats) return null;
  const fish = fishForCleared(stats.completedCount);
  const next = nextFishAt(stats.completedCount);
  const tankH = Math.round(height * 0.62);

  return (
    <Screen style={{ paddingTop: 0 }}>
      <View style={{ height: insets.top }} />
      <View style={styles.top}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Txt variant="title" color={colors.cyan}>‹ Back</Txt></Pressable>
        <Txt variant="title">Sanctuary</Txt>
        <View style={{ width: 60 }} />
      </View>
      {/* The animation view swallows touches, so taps are caught on this wrapper instead. */}
      <View style={[styles.tank, { height: tankH }]} onTouchStart={() => { fx.bump(); setFeeds((n) => n + 1); }}
        accessible accessibilityLabel="Fish tank. Tap to feed the fish." accessibilityRole="button">
        <AquariumScene fishCount={fish} hunger={0} fishColor={getItem(equipped).color} feedTick={feeds} width={width - 32} height={tankH} />
      </View>
      <View style={styles.info}>
        <Txt variant="body">🐠 {fish} {fish === 1 ? 'fish' : 'fish swimming'}</Txt>
        <Txt variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>
          Tap the tank to feed them. {next ? `Another fish joins when you have cleared ${next} quests (you are at ${stats.completedCount}).` : 'Your tank is full!'}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  tank: { marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1.5, borderColor: alpha(colors.cyan, 0.5), backgroundColor: '#04111c', shadowColor: colors.cyan, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  info: { alignItems: 'center', gap: 8, padding: 16 },
});
