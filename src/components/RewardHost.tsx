import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn, FadeOut, SlideInUp, SlideOutUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt } from './Txt';
import { Burst } from './Burst';
import { Confetti } from './Confetti';
import { LevelUpScene } from '@/rive/scenes';
import { getAchievement } from '@/logic/achievements';
import { Reward, useApp } from '@/store/useApp';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

const TOAST_MS = 2600;

function LevelUpOverlay({ reward, onClose }: { reward: Reward; onClose: () => void }) {
  const pulse = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 900 })), -1);
    shake.value = withSequence(withTiming(10, { duration: 50 }), withTiming(-10, { duration: 50 }), withTiming(6, { duration: 50 }), withTiming(0, { duration: 80 }));
  }, [pulse, shake]);
  const title = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 0.06 }, { translateX: shake.value }], textShadowRadius: 12 + pulse.value * 18 }));
  const badges = reward.newAchievements.map(getAchievement).filter((a): a is NonNullable<typeof a> => !!a);

  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(250)} style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Dismiss level up" />
      <Confetti trigger={reward.id} />
      <View pointerEvents="none" style={styles.center}>
        <Animated.View entering={SlideInUp.springify().damping(12)}>
          <Animated.Text style={[styles.levelTitle, title]}>LEVEL UP!</Animated.Text>
        </Animated.View>
        {/* The card's own XP row shows placeholder numbers that can't be bound, so crop it off and show real XP below. */}
        <View style={styles.card}>
          <LevelUpScene level={reward.levelAfter} size={240} />
          <Burst trigger={1} color={colors.gold} radius={120} />
        </View>
        <Txt variant="display" color={colors.gold}>{reward.xpIntoLevel} / {reward.xpForLevel} XP</Txt>
        <Txt variant="caption" color={colors.muted}>to level {reward.levelAfter + 1}</Txt>
        {badges.map((b) => (
          <Animated.View key={b.id} entering={FadeIn.delay(500)} style={styles.badgeRow}>
            <Txt variant="body">{b.icon}  {b.title}</Txt>
          </Animated.View>
        ))}
        <Txt variant="caption" color={colors.muted} style={{ marginTop: 18 }}>tap anywhere to continue</Txt>
      </View>
    </Animated.View>
  );
}

function RewardToast({ reward }: { reward: Reward }) {
  const insets = useSafeAreaInsets();
  const badges = reward.newAchievements.map(getAchievement).filter((a): a is NonNullable<typeof a> => !!a);
  const scale = useSharedValue(0.8);
  useEffect(() => { scale.value = withSpring(1, { damping: 9, stiffness: 220 }); }, [scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View entering={SlideInUp.springify().damping(14)} exiting={SlideOutUp.duration(220)}
      style={[styles.toastWrap, { top: insets.top + 10 }]} pointerEvents="none">
      <Animated.View style={[styles.toast, pop]}>
        <Txt variant="title" color={colors.gold}>+{reward.xpGained} XP</Txt>
        {reward.streak > 1 && <Txt variant="body" color={colors.magenta}>  🔥{reward.streak}</Txt>}
      </Animated.View>
      {badges.map((b) => (
        <Animated.View key={b.id} entering={FadeIn.delay(300)} style={[styles.toast, { marginTop: 8, borderColor: colors.gold }]}>
          <Txt variant="body">{b.icon}  Achievement: </Txt>
          <Txt variant="body" color={colors.gold}>{b.title}</Txt>
        </Animated.View>
      ))}
    </Animated.View>
  );
}

/** Renders XP toasts and the full-screen level-up celebration for completed quests. */
export function RewardHost() {
  const reward = useApp((s) => s.reward);
  const dismiss = useApp((s) => s.dismissReward);

  useEffect(() => {
    if (!reward) return;
    if (reward.leveledUp) {
      fx.success(); // the level-up overlay stays until tapped
      return;
    }
    const timer = setTimeout(dismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [reward, dismiss]);

  if (!reward) return null;
  return reward.leveledUp
    ? <LevelUpOverlay key={reward.id} reward={reward} onClose={dismiss} />
    : <RewardToast key={reward.id} reward={reward} />;
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: alpha('#000000', 0.82), zIndex: 100 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  card: { width: 150, height: 172, borderRadius: 22, overflow: 'hidden', alignItems: 'center' },
  levelTitle: { fontFamily: 'Orbitron_900Black', fontSize: 40, color: colors.cyan, letterSpacing: 3, textShadowColor: colors.cyan, textShadowOffset: { width: 0, height: 0 } },
  badgeRow: { marginTop: 8, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.gold, backgroundColor: alpha(colors.gold, 0.12) },
  toastWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 90 },
  toast: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.gold, paddingHorizontal: 18, paddingVertical: 10, shadowColor: colors.gold, shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 10 },
});
