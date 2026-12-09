import React, { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { AnimatedCheck } from './AnimatedCheck';
import { Burst } from './Burst';
import { RankBadge } from './RankBadge';
import { Txt } from './Txt';
import { alpha, colors, radius, rankColor } from '@/theme';
import { CATEGORY_META } from '@/logic/categories';
import { formatDayLabel } from '@/logic/dates';
import { questXp } from '@/logic/xp';
import type { Quest } from '@/db/types';
import * as fx from '@/lib/haptics';

type Props = {
  quest: Quest;
  today: string;
  streak: number;
  index?: number;
  onToggle: (id: string) => void;
  onOpen: (id: string) => void;
  onToggleSubtask: (id: string, done: boolean) => void;
};

function QuestRowBase({ quest, today, streak, index = 0, onToggle, onOpen, onToggleSubtask }: Props) {
  const done = quest.completedAt !== null;
  const c = rankColor[quest.rank];
  const [burst, setBurst] = useState(0);
  const wasDone = useRef(done);

  useEffect(() => {
    if (done && !wasDone.current) setBurst((b) => b + 1);
    wasDone.current = done;
  }, [done]);

  const total = quest.subtasks.length;
  const cleared = quest.subtasks.filter((s) => s.done).length;
  const overdue = !done && quest.dueDate !== null && quest.dueDate < today;
  const xp = done ? quest.xpAwarded : questXp(quest.rank, total, streak);
  const cat = CATEGORY_META[quest.category];

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 45).springify().damping(16)}
      layout={LinearTransition.springify().damping(18)}
      style={[styles.card, { borderColor: alpha(c, done ? 0.18 : 0.5), opacity: done ? 0.62 : 1 }]}
    >
      <View style={styles.top}>
        <View>
          <AnimatedCheck checked={done} color={c} label={`${done ? 'Undo' : 'Complete'} ${quest.title}`}
            onPress={() => { if (done) fx.tap(); else fx.bump(); onToggle(quest.id); }} />
          <Burst trigger={burst} color={c} radius={40} />
        </View>
        <Pressable style={styles.body} onPress={() => onOpen(quest.id)} accessibilityRole="button" accessibilityLabel={`Open ${quest.title}`}>
          <Txt variant="body" numberOfLines={2} style={done && styles.struck}>{quest.title}</Txt>
          <View style={styles.meta}>
            <RankBadge rank={quest.rank} size={20} />
            <Txt variant="caption" color={colors.muted}>{cat.icon} {cat.label}</Txt>
            {quest.dueDate ? (
              <Txt variant="caption" color={overdue ? colors.red : colors.muted}>
                {overdue ? '⚠ ' : '⏱ '}{formatDayLabel(quest.dueDate, today)}
              </Txt>
            ) : null}
          </View>
        </Pressable>
        <View style={styles.xp}>
          <Txt variant="label" color={done ? colors.muted : colors.gold}>+{xp}</Txt>
          <Txt variant="caption" color={colors.faint} style={{ fontSize: 11 }}>XP</Txt>
        </View>
      </View>

      {total > 0 && (
        <View style={styles.boss}>
          <View style={styles.hpRow}>
            <Txt variant="label" color={colors.red} style={{ fontSize: 11 }}>BOSS HP</Txt>
            <Txt variant="caption" color={colors.muted}>{total - cleared}/{total}</Txt>
          </View>
          <View style={styles.hpTrack}>
            <View style={[styles.hpFill, { width: `${((total - cleared) / total) * 100}%` }]} />
          </View>
          {!done && quest.subtasks.map((s) => (
            <View key={s.id} style={styles.sub}>
              <AnimatedCheck size={22} checked={s.done} color={colors.red} label={`Sub-quest ${s.title}`}
                onPress={() => { fx.tap(); onToggleSubtask(s.id, !s.done); }} />
              <Txt variant="caption" color={s.done ? colors.faint : colors.text} style={[{ flex: 1, fontSize: 15 }, s.done && styles.struck]}>{s.title}</Txt>
            </View>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

export const QuestRow = memo(QuestRowBase);

const styles = StyleSheet.create({
  card: { backgroundColor: alpha(colors.card, 0.8), borderRadius: radius.md, borderWidth: 1, padding: 12, marginBottom: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  body: { flex: 1, gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  xp: { alignItems: 'center', minWidth: 34 },
  struck: { textDecorationLine: 'line-through', color: colors.muted },
  boss: { marginTop: 10, gap: 6 },
  hpRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hpTrack: { height: 6, borderRadius: 3, backgroundColor: alpha(colors.red, 0.18), overflow: 'hidden' },
  hpFill: { height: '100%', backgroundColor: colors.red, borderRadius: 3 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4, paddingTop: 2 },
});
