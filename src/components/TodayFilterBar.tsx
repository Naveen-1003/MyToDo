import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Txt } from './Txt';
import { CalendarGrid } from './CalendarGrid';
import { DayKey, formatDayLabel, monthName, parseDayKey, shiftMonth } from '@/logic/dates';
import type { TodayFilter } from '@/logic/todayFilter';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

const CHIPS: { value: Exclude<TodayFilter, 'date'>; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'nodate', label: 'No date' },
];

/** Filter chips for the Today list, plus a calendar popup to pick one exact due date. */
export function TodayFilterBar({ filter, date, today, counts, onChange }: {
  filter: TodayFilter; date: DayKey | null; today: DayKey;
  counts: Partial<Record<TodayFilter, number>>;
  onChange: (filter: TodayFilter, date: DayKey | null) => void;
}) {
  const [picking, setPicking] = useState(false);
  // Popup = 16px screen margin + 12px sheet padding each side. A width divisible by 7 keeps all 7 columns on one row.
  const gridW = Math.floor((useWindowDimensions().width - 56) / 7) * 7;
  const base = parseDayKey(date ?? today);
  const [view, setView] = useState({ year: base.getFullYear(), month0: base.getMonth() });

  const openPicker = () => {
    fx.tap();
    const d = parseDayKey(date ?? today);
    setView({ year: d.getFullYear(), month0: d.getMonth() });
    setPicking(true);
  };
  const go = (delta: number) => { fx.tap(); setView((v) => shiftMonth(v.year, v.month0, delta)); };

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.scroll}>
        {CHIPS.map((c) => {
          const on = filter === c.value;
          const n = counts[c.value];
          return (
            <Pressable key={c.value} onPress={() => { fx.tap(); onChange(c.value, null); }}
              accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
              <Txt variant="label" color={on ? colors.bg : colors.muted}>{c.label}{n !== undefined ? ` · ${n}` : ''}</Txt>
            </Pressable>
          );
        })}
        <Pressable onPress={openPicker} accessibilityRole="button" accessibilityLabel="Pick a date"
          accessibilityState={{ selected: filter === 'date' }} style={[styles.chip, filter === 'date' && styles.chipOn]}>
          <Txt variant="label" color={filter === 'date' ? colors.bg : colors.muted}>
            {filter === 'date' && date ? `📅 ${formatDayLabel(date, today)}` : '📅 Pick date'}
          </Txt>
        </Pressable>
      </ScrollView>

      <Modal visible={picking} transparent animationType="fade" onRequestClose={() => setPicking(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPicking(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.head}>
              <Pressable onPress={() => go(-1)} style={styles.nav} accessibilityRole="button" accessibilityLabel="Previous month">
                <Txt variant="title" color={colors.cyan}>‹</Txt>
              </Pressable>
              <Txt variant="title">{monthName(view.month0)} {view.year}</Txt>
              <Pressable onPress={() => go(1)} style={styles.nav} accessibilityRole="button" accessibilityLabel="Next month">
                <Txt variant="title" color={colors.cyan}>›</Txt>
              </Pressable>
            </View>
            <View style={{ width: gridW, alignSelf: 'center' }}>
            <CalendarGrid year={view.year} month0={view.month0} selected={filter === 'date' ? date : null} today={today}
              onSelect={(k) => { onChange('date', k); setPicking(false); }} />
            </View>
            <Pressable onPress={() => setPicking(false)} accessibilityRole="button" style={styles.cancel}>
              <Txt variant="label" color={colors.muted}>Cancel</Txt>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { marginHorizontal: -16, marginBottom: 4 },
  chips: { paddingHorizontal: 16, gap: 8, paddingBottom: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.card, 0.9) },
  chipOn: { backgroundColor: colors.cyan, borderColor: colors.cyan },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: alpha(colors.cyan, 0.4), padding: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: alpha(colors.cyan, 0.4) },
  cancel: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 20, marginTop: 4 },
});
