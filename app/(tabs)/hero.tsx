import React from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { GlowCard } from '@/components/GlowCard';
import { XpBar } from '@/components/XpBar';
import { Companion } from '@/components/Companion';
import { Segmented } from '@/components/Segmented';
import { RemindersCard } from '@/components/RemindersCard';
import { BackupCard } from '@/components/BackupCard';
import { useApp, Character } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { ACHIEVEMENTS } from '@/logic/achievements';
import { ALL_ITEMS, ShopItem } from '@/logic/shop';
import { RIVE_CREDITS } from '@/rive/assets';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <View style={[styles.stat, { borderColor: alpha(color, 0.4) }]}>
      <Txt variant="title" color={color}>{value}</Txt>
      <Txt variant="label" color={colors.muted} style={{ fontSize: 10 }}>{label}</Txt>
    </View>
  );
}

const CAPTIONS: Record<Character, string> = {
  blinky: 'Blinky wears whichever colourway you equip in Looks below.',
  girl: 'Touch her and she will watch your finger.',
  kuzu: 'Tap left or right to wiggle Kuzu’s ears.',
  mascot: 'Orson waves, cheers and snacks on cookies. Give him a poke!',
  merv: 'Merv waves, cheers and snacks on cookies. Give him a poke!',
};

export default function HeroScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const pad = useBottomPad(24);
  const stats = useApp((s) => s.stats);
  const unlocked = useApp((s) => s.unlocked);
  const equipped = useApp((s) => s.equipped);
  const character = useApp((s) => s.character);
  const haptics = useApp((s) => s.haptics);
  const equipItem = useApp((s) => s.equipItem);
  const setCharacter = useApp((s) => s.setCharacter);
  const setHaptics = useApp((s) => s.setHaptics);

  if (!stats) return null;

  const onPick = async (item: ShopItem) => {
    await equipItem(item.id);
    fx.tap();
  };

  const openLink = (url: string) => { Linking.openURL(url).catch(() => Alert.alert('Could not open link', url)); };

  return (
    <Screen ambient="embers">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Txt variant="label" color={colors.cyan}>System // Hero</Txt>

        <Animated.View entering={FadeInDown.duration(450)}>
          <GlowCard glow={colors.cyan} style={{ gap: 10 }}>
            <Txt variant="display" color={colors.cyan}>LV {stats.level}</Txt>
            <XpBar progress={stats.levelInfo.progress} height={14} />
            <Txt variant="caption" color={colors.muted}>{stats.levelInfo.xpIntoLevel} / {stats.levelInfo.xpForLevel} XP to level {stats.level + 1}</Txt>
            <View style={styles.statRow}>
              <Stat label="Total XP" value={stats.totalXp} color={colors.gold} />
              <Stat label="Cleared" value={stats.completedCount} color={colors.green} />
              <Stat label="Streak" value={stats.currentStreak} color={colors.magenta} />
              <Stat label="Best" value={stats.bestStreak} color={colors.violet} />
            </View>
          </GlowCard>
        </Animated.View>

        <GlowCard glow={colors.violet} solid style={{ padding: 0, overflow: 'hidden' }}>
          {focused ? <Companion height={210} id="hero" preload /> : <View style={{ height: 210 }} />}
          <View style={{ padding: 14, paddingTop: 4 }}>
            <Segmented<Character> value={character} onChange={(c) => { void setCharacter(c); }}
              options={[{ value: 'girl', label: 'Girl' }, { value: 'blinky', label: 'Blinky' }, { value: 'kuzu', label: 'Kuzu' }, { value: 'mascot', label: 'Orson' }, { value: 'merv', label: 'Merv' }]} />
            <Txt variant="caption" color={colors.muted} style={{ marginTop: 8 }}>
              {CAPTIONS[character]}
            </Txt>
            <Pressable onPress={() => router.push('/sanctuary')} style={styles.link} accessibilityRole="button">
              <Txt variant="label" color={colors.cyan}>🐠 Visit the sanctuary →</Txt>
            </Pressable>
          </View>
        </GlowCard>

        <GlowCard glow={colors.gold}>
          <Txt variant="title">Looks</Txt>
          <Txt variant="caption" color={colors.muted} style={{ marginTop: 2, marginBottom: 10 }}>Colours change Blinky and the fish in the Sanctuary.</Txt>
          {ALL_ITEMS.map((item) => {
            const active = equipped === item.id;
            return (
              <View key={item.id} style={styles.shopRow}>
                <View style={[styles.swatch, { backgroundColor: item.color, borderColor: item.color, shadowColor: item.color }]} />
                <View style={{ flex: 1 }}>
                  <Txt variant="body">{item.name}</Txt>
                  <Txt variant="caption" color={colors.muted}>Blinky · {item.blurb}</Txt>
                </View>
                <Pressable onPress={() => { void onPick(item); }} accessibilityRole="button"
                  accessibilityLabel={active ? `${item.name} equipped` : `Equip ${item.name}`}
                  style={[styles.buy, active && { backgroundColor: alpha(colors.green, 0.18), borderColor: colors.green }]}>
                  <Txt variant="label" color={active ? colors.green : colors.cyan}>
                    {active ? 'Equipped' : 'Equip'}
                  </Txt>
                </Pressable>
              </View>
            );
          })}
        </GlowCard>

        <GlowCard glow={colors.violet}>
          <Txt variant="title" style={{ marginBottom: 10 }}>Achievements · {Object.keys(unlocked).length}/{ACHIEVEMENTS.length}</Txt>
          <View style={styles.achGrid}>
            {ACHIEVEMENTS.map((a) => {
              const on = a.id in unlocked;
              return (
                <View key={a.id} style={[styles.ach, !on && { opacity: 0.35 }]} accessibilityLabel={`${a.title}: ${a.description} ${on ? 'Unlocked' : 'Locked'}`}>
                  <Txt variant="title" style={{ fontSize: 26 }}>{on ? a.icon : '🔒'}</Txt>
                  <Txt variant="label" color={on ? colors.gold : colors.muted} style={{ fontSize: 10, textAlign: 'center' }} numberOfLines={1}>{a.title}</Txt>
                  <Txt variant="caption" color={colors.faint} style={{ fontSize: 11, textAlign: 'center' }} numberOfLines={2}>{a.description}</Txt>
                </View>
              );
            })}
          </View>
        </GlowCard>

        <BackupCard />

        <RemindersCard />

        <GlowCard glow={colors.border}>
          <View style={styles.rowBetween}>
            <Txt variant="title">Haptics</Txt>
            <Pressable onPress={() => { void setHaptics(!haptics); }} accessibilityRole="switch" accessibilityState={{ checked: haptics }} style={styles.btn}>
              <Txt variant="label" color={haptics ? colors.green : colors.muted}>{haptics ? 'On' : 'Off'}</Txt>
            </Pressable>
          </View>
        </GlowCard>

        <GlowCard glow={colors.border}>
          <Txt variant="title" style={{ marginBottom: 6 }}>Credits</Txt>
          <Txt variant="caption" color={colors.muted} style={{ marginBottom: 8 }}>Animations from the Rive Community (CC BY). Thank you to their creators:</Txt>
          {RIVE_CREDITS.map((c) => (
            <Pressable key={c.url} onPress={() => openLink(c.url)} accessibilityRole="link" style={{ paddingVertical: 4 }}>
              <Txt variant="caption" color={colors.cyan}>{c.title} · {c.author}</Txt>
            </Pressable>
          ))}
        </GlowCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, borderWidth: 1 },
  link: { marginTop: 10, alignSelf: 'flex-start' },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.8, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  buy: { minWidth: 84, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  achGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ach: { width: '31%', alignItems: 'center', gap: 2, paddingVertical: 8 },
  btn: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
});
