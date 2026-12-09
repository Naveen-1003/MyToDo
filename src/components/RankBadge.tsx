import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { alpha, rankColor } from '@/theme';
import type { Rank } from '@/logic/xp';

export function RankBadge({ rank, size = 26 }: { rank: Rank; size?: number }) {
  const c = rankColor[rank];
  return (
    <View style={[styles.badge, { width: size, height: size, borderColor: c, backgroundColor: alpha(c, 0.16), shadowColor: c }]}>
      <Txt variant="label" color={c} style={{ fontSize: size * 0.5, letterSpacing: 0 }}>{rank}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderWidth: 1.5, borderRadius: 8, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.7, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
});
