import React, { memo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { colors } from '@/theme';
import { DayKey, monthGrid, parseDayKey, weekdayLabels } from '@/logic/dates';
import * as fx from '@/lib/haptics';

export type DayMarker = { colors: string[]; allDone: boolean };

type Props = {
  year: number;
  month0: number;
  selected: DayKey | null;
  today: DayKey;
  markers?: Record<DayKey, DayMarker>;
  onSelect: (key: DayKey) => void;
};

const CELL_H = 54;

function CalendarGridBase({ year, month0, selected, today, markers, onSelect }: Props) {
  const [width, setWidth] = useState(0);
  const cells = monthGrid(year, month0, 1);
  const cw = width / 7;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.row}>
        {weekdayLabels(1).map((l, i) => (
          <View key={i} style={{ width: cw || '14.28%', alignItems: 'center', paddingBottom: 6 }}>
            <Txt variant="label" color={colors.faint} style={{ fontSize: 11 }}>{l}</Txt>
          </View>
        ))}
      </View>
      {width > 0 && (
        <View style={styles.grid}>
          {cells.map((c) => {
            const isSel = c.key === selected;
            const isToday = c.key === today;
            const m = markers?.[c.key];
            return (
              <Pressable key={c.key} onPress={() => { fx.tap(); onSelect(c.key); }}
                accessibilityRole="button" accessibilityLabel={c.key} accessibilityState={{ selected: isSel }}
                style={{ width: cw, height: CELL_H, alignItems: 'center', justifyContent: 'center' }}>
                <View style={[styles.cell, isToday && styles.today, isSel && styles.selected]}>
                  <Txt variant="body" color={isSel ? colors.bg : c.inMonth ? colors.text : colors.faint}
                    style={{ fontFamily: isSel || isToday ? 'Rajdhani_700Bold' : 'Rajdhani_500Medium', opacity: c.inMonth ? 1 : 0.45 }}>
                    {parseDayKey(c.key).getDate()}
                  </Txt>
                  <View style={styles.dots}>
                    {(m?.colors ?? []).slice(0, 3).map((col, i) => (
                      <View key={i} style={[styles.dot, { backgroundColor: isSel ? colors.bg : col, opacity: m?.allDone ? 0.45 : 1 }]} />
                    ))}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

export const CalendarGrid = memo(CalendarGridBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: 42, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 2 },
  today: { borderWidth: 1.5, borderColor: colors.magenta },
  selected: { backgroundColor: colors.cyan },
  dots: { flexDirection: 'row', gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
