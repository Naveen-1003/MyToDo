import React, { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { CalendarGrid } from '@/components/CalendarGrid';
import { useApp } from '@/store/useApp';
import { CATEGORIES, CATEGORY_META, Category } from '@/logic/categories';
import { addDays, DayKey, formatDayLabel, isValidDayKey, monthName, parseDayKey, shiftMonth } from '@/logic/dates';
import { questXp, RANKS, RANK_LABEL, RANK_XP, Rank } from '@/logic/xp';
import { newId } from '@/lib/id';
import { alpha, colors, fonts, radius, rankColor } from '@/theme';
import * as fx from '@/lib/haptics';

type SubDraft = { key: string; id?: string; title: string; done: boolean };

export default function QuestEditor() {
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const router = useRouter();
  const isNew = id === 'new';
  const existing = useApp((s) => s.quests.find((q) => q.id === id));
  const today = useApp((s) => s.today);
  const streak = useApp((s) => s.stats?.currentStreak ?? 0);
  const addQuest = useApp((s) => s.addQuest);
  const editQuest = useApp((s) => s.editQuest);
  const removeQuest = useApp((s) => s.removeQuest);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [details, setDetails] = useState(existing?.details ?? '');
  const [rank, setRank] = useState<Rank>(existing?.rank ?? 'E');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'life');
  const [dueDate, setDueDate] = useState<DayKey | null>(existing ? existing.dueDate : isValidDayKey(date) ? date : null);
  const [subs, setSubs] = useState<SubDraft[]>(
    () => (existing?.subtasks ?? []).map((s) => ({ key: s.id, id: s.id, title: s.title, done: s.done })),
  );
  const [focusKey, setFocusKey] = useState<string | null>(null); // newly added sub-quest takes focus
  const [showCal, setShowCal] = useState(false);
  const [cal, setCal] = useState(() => { const d = parseDayKey(dueDate ?? today); return { year: d.getFullYear(), month0: d.getMonth() }; });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const subCount = useMemo(() => subs.filter((s) => s.title.trim()).length, [subs]);

  if (!isNew && !existing) {
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Txt variant="title">Quest not found</Txt>
        <Pressable onPress={() => router.back()} style={styles.btn}><Txt variant="label" color={colors.cyan}>Back</Txt></Pressable>
      </Screen>
    );
  }

  const save = async () => {
    if (saving) return;
    if (!title.trim()) { setError('Give your quest a name.'); fx.warn(); return; }
    setSaving(true);
    try {
      const input = { title: title.trim(), details: details.trim(), rank, category, dueDate };
      const subtasks = subs.map((s) => ({ id: s.id, title: s.title, done: s.done }));
      if (isNew) await addQuest(input, subtasks); else await editQuest(id, input, subtasks);
      fx.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save quest', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const remove = () => {
    Alert.alert('Abandon this quest?', 'It will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await removeQuest(id); fx.warn(); router.back(); } },
    ]);
  };

  const chip = (label: string, on: boolean, onPress: () => void, tint: string = colors.cyan) => (
    <Pressable key={label} onPress={() => { fx.tap(); onPress(); }} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={[styles.chip, on && { backgroundColor: alpha(tint, 0.18), borderColor: tint }]}>
      <Txt variant="label" color={on ? tint : colors.muted}>{label}</Txt>
    </Pressable>
  );

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Txt variant="label" color={colors.muted}>Cancel</Txt></Pressable>
          <Txt variant="title">{isNew ? 'New quest' : 'Edit quest'}</Txt>
          <Pressable onPress={save} disabled={saving} hitSlop={10} accessibilityRole="button" accessibilityLabel="Save quest"><Txt variant="label" color={colors.cyan}>Save</Txt></Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View>
            <TextInput value={title} onChangeText={(t) => { setTitle(t); if (error) setError(null); }} placeholder="Quest name" placeholderTextColor={colors.faint}
              maxLength={140} style={[styles.title, { borderBottomColor: error ? colors.red : rankColor[rank] }]} accessibilityLabel="Quest name" autoFocus={isNew} />
            {error && <Txt variant="caption" color={colors.red} style={{ marginTop: 4 }}>{error}</Txt>}
          </View>

          <TextInput value={details} onChangeText={setDetails} placeholder="Details (optional)" placeholderTextColor={colors.faint} multiline
            textAlignVertical="top" style={styles.details} accessibilityLabel="Quest details" />

          <View style={{ gap: 8 }}>
            <Txt variant="label" color={colors.muted}>Difficulty rank · pays {questXp(rank, subCount, streak)} XP</Txt>
            <View style={styles.rankRow}>
              {RANKS.map((r) => (
                <Pressable key={r} onPress={() => { fx.tap(); setRank(r); }} accessibilityRole="button" accessibilityState={{ selected: rank === r }} accessibilityLabel={`Rank ${r}`}
                  style={[styles.rank, { borderColor: rankColor[r], backgroundColor: rank === r ? alpha(rankColor[r], 0.25) : 'transparent', shadowColor: rankColor[r], shadowOpacity: rank === r ? 0.9 : 0 }]}>
                  <Txt variant="title" color={rankColor[r]}>{r}</Txt>
                  <Txt variant="caption" color={colors.muted} style={{ fontSize: 11 }}>{RANK_XP[r]}</Txt>
                </Pressable>
              ))}
            </View>
            <Txt variant="caption" color={colors.muted}>{RANK_LABEL[rank]}</Txt>
          </View>

          <View style={{ gap: 8 }}>
            <Txt variant="label" color={colors.muted}>Category</Txt>
            <View style={styles.wrap}>{CATEGORIES.map((c) => chip(`${CATEGORY_META[c].icon} ${CATEGORY_META[c].label}`, category === c, () => setCategory(c), colors.violet))}</View>
          </View>

          <View style={{ gap: 8 }}>
            <Txt variant="label" color={colors.muted}>Due · {dueDate ? formatDayLabel(dueDate, today) : 'anytime'}</Txt>
            <View style={styles.wrap}>
              {chip('Anytime', dueDate === null, () => { setDueDate(null); setShowCal(false); })}
              {chip('Today', dueDate === today, () => { setDueDate(today); setShowCal(false); })}
              {chip('Tomorrow', dueDate === addDays(today, 1), () => { setDueDate(addDays(today, 1)); setShowCal(false); })}
              {chip('Pick date', showCal, () => setShowCal((v) => !v), colors.magenta)}
            </View>
            {showCal && (
              <View style={styles.calBox}>
                <View style={styles.calHead}>
                  <Pressable onPress={() => setCal((c) => shiftMonth(c.year, c.month0, -1))} hitSlop={10} accessibilityLabel="Previous month"><Txt variant="title" color={colors.cyan}>‹</Txt></Pressable>
                  <Txt variant="body">{monthName(cal.month0)} {cal.year}</Txt>
                  <Pressable onPress={() => setCal((c) => shiftMonth(c.year, c.month0, 1))} hitSlop={10} accessibilityLabel="Next month"><Txt variant="title" color={colors.cyan}>›</Txt></Pressable>
                </View>
                <CalendarGrid year={cal.year} month0={cal.month0} selected={dueDate} today={today} onSelect={(k) => { setDueDate(k); setShowCal(false); }} />
              </View>
            )}
          </View>

          <View style={{ gap: 8 }}>
            <Txt variant="label" color={colors.muted}>Boss sub-quests {subCount > 0 ? '· +50% XP' : '(optional)'}</Txt>
            {subs.map((s, i) => (
              <View key={s.key} style={styles.subRow}>
                <TextInput value={s.title} onChangeText={(t) => setSubs((arr) => arr.map((x, j) => (j === i ? { ...x, title: t } : x)))}
                  placeholder={`Sub-quest ${i + 1}`} placeholderTextColor={colors.faint} maxLength={120} style={styles.subInput} accessibilityLabel={`Sub-quest ${i + 1}`}
                  autoFocus={s.key === focusKey} />
                <Pressable onPress={() => { fx.tap(); setSubs((arr) => arr.filter((_, j) => j !== i)); }} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove sub-quest ${i + 1}`}>
                  <Txt variant="title" color={colors.red}>×</Txt>
                </Pressable>
              </View>
            ))}
            <Pressable onPress={() => { fx.tap(); const key = newId(); setFocusKey(key); setSubs((arr) => [...arr, { key, title: '', done: false }]); }} style={styles.btn} accessibilityRole="button">
              <Txt variant="label" color={colors.cyan}>+ Add sub-quest</Txt>
            </Pressable>
          </View>

          {!isNew && (
            <Pressable onPress={remove} style={[styles.btn, { borderColor: alpha(colors.red, 0.6) }]} accessibilityRole="button">
              <Txt variant="label" color={colors.red}>Delete quest</Txt>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontFamily: fonts.display, fontSize: 20, color: colors.text, borderBottomWidth: 2, paddingVertical: 8 },
  details: { minHeight: 80, fontFamily: fonts.bodySemi, fontSize: 16, color: colors.text, backgroundColor: alpha(colors.card, 0.8), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12 },
  rankRow: { flexDirection: 'row', gap: 8 },
  rank: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, borderWidth: 1.5, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  calBox: { backgroundColor: alpha(colors.card, 0.9), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 8 },
  calHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subInput: { flex: 1, height: 42, fontFamily: fonts.bodySemi, fontSize: 16, color: colors.text, backgroundColor: alpha(colors.card, 0.8), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 },
  btn: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
});
