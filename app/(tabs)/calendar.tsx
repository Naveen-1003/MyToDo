import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeIn, FadeInRight, FadeInLeft } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { GlowCard } from '@/components/GlowCard';
import { CalendarGrid, DayMarker } from '@/components/CalendarGrid';
import { QuestRow } from '@/components/QuestRow';
import { useApp } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { DayKey, formatDayLabel, monthName, parseDayKey, shiftMonth } from '@/logic/dates';
import { RANKS } from '@/logic/xp';
import { alpha, colors, radius, rankColor } from '@/theme';
import * as fx from '@/lib/haptics';

export default function CalendarScreen() {
  const router = useRouter();
  const pad = useBottomPad(24);
  const quests = useApp((s) => s.quests);
  const stats = useApp((s) => s.stats);
  const today = useApp((s) => s.today);
  const toggleQuest = useApp((s) => s.toggleQuest);
  const toggleSubtask = useApp((s) => s.toggleSubtask);

  const start = parseDayKey(today);
  const [view, setView] = useState({ year: start.getFullYear(), month0: start.getMonth() });
  const [dir, setDir] = useState<1 | -1>(1);
  const [selected, setSelected] = useState<DayKey>(today);

  const markers = useMemo(() => {
    const byDay: Record<DayKey, { quests: typeof quests }> = {};
    for (const q of quests) {
      if (q.dueDate) (byDay[q.dueDate] ??= { quests: [] }).quests.push(q);
    }
    const out: Record<DayKey, DayMarker> = {};
    for (const [day, v] of Object.entries(byDay)) {
      const sorted = [...v.quests].sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank));
      out[day] = { colors: sorted.map((q) => rankColor[q.rank]), allDone: v.quests.every((q) => q.completedAt !== null) };
    }
    return out;
  }, [quests]);

  const dayQuests = useMemo(() => {
    const due = quests.filter((q) => q.dueDate === selected);
    const doneElsewhere = quests.filter((q) => q.completedDay === selected && q.dueDate !== selected);
    return [...due, ...doneElsewhere].sort((a, b) => Number(a.completedAt !== null) - Number(b.completedAt !== null));
  }, [quests, selected]);

  const go = useCallback((delta: number) => {
    fx.tap();
    setDir(delta > 0 ? 1 : -1);
    setView((v) => shiftMonth(v.year, v.month0, delta));
  }, []);

  const open = useCallback((id: string) => router.push({ pathname: '/quest/[id]', params: { id } }), [router]);
  const onToggle = useCallback((id: string) => { void toggleQuest(id); }, [toggleQuest]);
  const onSub = useCallback((id: string, d: boolean) => { void toggleSubtask(id, d); }, [toggleSubtask]);
  const jumpToday = () => { fx.tap(); const t = parseDayKey(today); setView({ year: t.getFullYear(), month0: t.getMonth() }); setSelected(today); };

  return (
    <Screen ambient="aurora">
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad }} showsVerticalScrollIndicator={false}>
        <Txt variant="label" color={colors.cyan}>System // Calendar</Txt>
        <View style={styles.head}>
          <Pressable onPress={() => go(-1)} style={styles.nav} accessibilityRole="button" accessibilityLabel="Previous month"><Txt variant="title" color={colors.cyan}>‹</Txt></Pressable>
          <Pressable onPress={jumpToday} accessibilityRole="button" accessibilityLabel="Jump to today">
            <Animated.View key={`${view.year}-${view.month0}`} entering={(dir === 1 ? FadeInRight : FadeInLeft).duration(260)}>
              <Txt variant="title" style={{ textAlign: 'center' }}>{monthName(view.month0)} {view.year}</Txt>
            </Animated.View>
          </Pressable>
          <Pressable onPress={() => go(1)} style={styles.nav} accessibilityRole="button" accessibilityLabel="Next month"><Txt variant="title" color={colors.cyan}>›</Txt></Pressable>
        </View>

        <GlowCard style={{ paddingHorizontal: 8 }}>
          <Animated.View key={`${view.year}-${view.month0}`} entering={FadeIn.duration(300)}>
            <CalendarGrid year={view.year} month0={view.month0} selected={selected} today={today} markers={markers}
              onSelect={(k) => {
                setSelected(k);
                const d = parseDayKey(k);
                if (d.getMonth() !== view.month0 || d.getFullYear() !== view.year) setView({ year: d.getFullYear(), month0: d.getMonth() });
              }} />
          </Animated.View>
        </GlowCard>

        <View style={styles.dayHead}>
          <Txt variant="title">{formatDayLabel(selected, today)}</Txt>
          <Pressable onPress={() => { fx.tap(); router.push({ pathname: '/quest/[id]', params: { id: 'new', date: selected } }); }}
            style={styles.add} accessibilityRole="button" accessibilityLabel="Add quest on this day">
            <Txt variant="label" color={colors.cyan}>+ Quest</Txt>
          </Pressable>
        </View>
        {dayQuests.length === 0
          ? <Txt variant="caption" color={colors.faint}>No quests on this day.</Txt>
          : dayQuests.map((q, i) => (
            <QuestRow key={q.id} quest={q} index={i} today={today} streak={stats?.currentStreak ?? 0}
              onToggle={onToggle} onOpen={open} onToggleSubtask={onSub} />
          ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 12 },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: alpha(colors.cyan, 0.4) },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 10 },
  add: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: alpha(colors.cyan, 0.5) },
});
