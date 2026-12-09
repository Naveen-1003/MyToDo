import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from './Txt';
import { alpha, colors, radius } from '@/theme';
import * as fx from '@/lib/haptics';

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { fx.tap(); onChange(o.value); }} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[styles.item, on && styles.itemOn]}>
            <Txt variant="label" color={on ? colors.bg : colors.muted}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: alpha(colors.card, 0.9), borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border },
  item: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.pill },
  itemOn: { backgroundColor: colors.cyan },
});
