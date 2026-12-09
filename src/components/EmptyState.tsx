import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { FollowCharacterScene } from '@/rive/scenes';
import { Txt } from './Txt';
import { alpha, colors } from '@/theme';

const DISC = 132;

/** The black-and-white follower sits in a glowing medallion so it reads as an avatar, not a loose sticker. */
export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <Animated.View entering={FadeIn.duration(500)} style={styles.wrap}>
      <View style={styles.disc}>
        <FollowCharacterScene size={DISC - 12} />
      </View>
      <Txt variant="title" style={{ textAlign: 'center' }}>{title}</Txt>
      <Txt variant="caption" color={colors.muted} style={{ textAlign: 'center' }}>{hint}</Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8, paddingVertical: 30, paddingHorizontal: 30 },
  disc: {
    width: DISC, height: DISC, borderRadius: DISC / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end',
    marginBottom: 6, backgroundColor: '#231B49', borderWidth: 1.5, borderColor: alpha(colors.violet, 0.7),
    shadowColor: colors.violet, shadowOpacity: 0.7, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
});
