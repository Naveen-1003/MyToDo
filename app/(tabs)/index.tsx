import React, { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { GlowCard } from '@/components/GlowCard';
import { XpBar } from '@/components/XpBar';
import { Companion } from '@/components/Companion';
import { QuestRow } from '@/components/QuestRow';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { StreakFireScene } from '@/rive/scenes';
import { PulseIcon } from '@/components/PulseIcon';
import { selectToday, useApp } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { companionMood, pickLine } from '@/logic/mood';
import { parseDayKey, monthName } from '@/logic/dates';
import { alpha, colors, radius } from '@/theme';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TodayScreen() {
  const router = useRouter();
  const pad = useBottomPad(90);
  const quests = useApp((s) => s.quests);
  const stats = useApp((s) => s.stats);
  const today = useApp((s) => s.today);
  const toggleQuest = useApp((s) => s.toggleQuest);
  const toggleSubtask = useApp((s) => s.toggleSubtask);

  const { active, anytime, done } = useMemo(() => selectToday(quests, today), [quests, today]);
  const open = useCallback((id: string) => router.push({ pathname: '/quest/[id]', params: { id } }), [router]);
  const onToggle = useCallback((id: string) => { void toggleQuest(id); }, [toggleQuest]);
  const onSub = useCallback((id: string, d: boolean) => { void toggleSubtask(id, d); }, [toggleSubtask]);

  if (!stats) return null;
  const d = parseDayKey(today);
  const mood = companionMood(stats.lastCompletionDay, stats.completedToday, today);
  const line = pickLine(mood, stats.completedCount + stats.completedToday);
  const atRisk = stats.currentStreak > 0 && stats.completedToday === 0;
  const total = active.length + anytime.length;
  const rowProps = { today, streak: stats.currentStreak, onToggle, onOpen: open, onToggleSubtask: onSub };

  return (
    <Screen ambient="sakura">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(500)} style={styles.header}>
          <View>
            <Txt variant="label" color={colors.cyan}>System // Today</Txt>
            <Txt variant="title" style={{ marginTop: 2 }}>{WEEKDAYS[d.getDay()]}, {monthName(d.getMonth()).slice(0, 3)} {d.getDate()}</Txt>
          </View>
          <Pressable onPress={() => router.push('/sanctuary')} accessibilityRole="button" accessibilityLabel="Open sanctuary" style={styles.pill}>
            <Txt variant="label" color={colors.cyan}>🐠 Sanctuary</Txt>
          </Pressable>
        </Animated.View>

        <GlowCard glow={colors.violet} solid style={styles.heroCard}>
          <Companion height={230} caption={line} id="today" />
          <View style={styles.levelRow}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.levelHead}>
                <Txt variant="title" color={colors.cyan}>LV {stats.level}</Txt>
                <Txt variant="caption" color={colors.muted}>{stats.levelInfo.xpIntoLevel}/{stats.levelInfo.xpForLevel} XP</Txt>
              </View>
              <XpBar progress={stats.levelInfo.progress} />
              <View style={[styles.levelHead, { justifyContent: 'flex-end' }]}>
                <Txt variant="caption" color={colors.muted}>{stats.completedToday} cleared today</Txt>
              </View>
            </View>
            <View style={styles.fire}>
              {stats.currentStreak > 0
                ? <StreakFireScene streak={stats.currentStreak} size={74} />
                : <Txt variant="caption" color={colors.faint} style={{ textAlign: 'center' }}>No streak{'\n'}yet</Txt>}
            </View>
          </View>
        </GlowCard>

        {atRisk && (
          <Animated.View entering={FadeInDown.delay(150)} style={styles.risk}>
            <PulseIcon glyph="⏳" size={34} />
            <Txt variant="caption" color={colors.text} style={{ flex: 1 }}>
              Streak at risk! Clear a quest today to keep your {stats.currentStreak}-day streak alive.
            </Txt>
          </Animated.View>
        )}

        <Txt variant="label" color={colors.muted} style={styles.section}>{`Today's quests · ${active.length}`}</Txt>
        {active.map((q, i) => <QuestRow key={q.id} quest={q} index={i} {...rowProps} />)}
        {active.length === 0 && done.length === 0 && anytime.length === 0 && (
          <EmptyState title="No quests yet" hint="Tap + to post your first quest and start earning XP." />
        )}
        {active.length === 0 && (done.length > 0 || anytime.length > 0) && (
          <Txt variant="caption" color={colors.faint} style={{ marginBottom: 10 }}>Nothing due today.</Txt>
        )}

        {anytime.length > 0 && (
          <>
            <Txt variant="label" color={colors.muted} style={styles.section}>Side quests · {anytime.length}</Txt>
            {anytime.map((q, i) => <QuestRow key={q.id} quest={q} index={i} {...rowProps} />)}
          </>
        )}

        {done.length > 0 && (
          <>
            <Txt variant="label" color={colors.muted} style={styles.section}>Cleared today · {done.length}</Txt>
            {done.map((q, i) => <QuestRow key={q.id} quest={q} index={i} {...rowProps} />)}
          </>
        )}
        {total === 0 && done.length > 0 && (
          <Txt variant="caption" color={colors.green} style={{ textAlign: 'center', marginTop: 4 }}>All clear! Great work, hero. ✨</Txt>
        )}
      </ScrollView>
      <Fab label="New quest" onPress={() => router.push({ pathname: '/quest/[id]', params: { id: 'new', date: today } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  pill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: alpha(colors.cyan, 0.5), backgroundColor: alpha(colors.cyan, 0.08) },
  heroCard: { marginBottom: 12, padding: 0, overflow: 'hidden' },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 2 },
  levelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  fire: { width: 78, height: 78, alignItems: 'center', justifyContent: 'center' },
  risk: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: alpha(colors.red, 0.6), backgroundColor: alpha(colors.red, 0.1), marginBottom: 12 },
  section: { marginTop: 8, marginBottom: 10 },
});
