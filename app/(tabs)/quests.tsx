import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Segmented } from '@/components/Segmented';
import { QuestRow } from '@/components/QuestRow';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { useApp } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { RANKS } from '@/logic/xp';
import type { Quest } from '@/db/types';
import { alpha, colors, fonts, radius } from '@/theme';

type Filter = 'active' | 'done' | 'all';

function sortQuests(list: Quest[], filter: Filter): Quest[] {
  const rankIdx = (q: Quest) => RANKS.indexOf(q.rank);
  return [...list].sort((a, b) => {
    const aDone = a.completedAt !== null, bDone = b.completedAt !== null;
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone && bDone) return (b.completedAt ?? 0) - (a.completedAt ?? 0);
    const ad = a.dueDate ?? '9999-99-99', bd = b.dueDate ?? '9999-99-99';
    if (ad !== bd) return ad < bd ? -1 : 1;
    if (rankIdx(a) !== rankIdx(b)) return rankIdx(b) - rankIdx(a);
    return a.createdAt - b.createdAt;
  });
}

export default function QuestsScreen() {
  const router = useRouter();
  const pad = useBottomPad(90);
  const quests = useApp((s) => s.quests);
  const stats = useApp((s) => s.stats);
  const today = useApp((s) => s.today);
  const toggleQuest = useApp((s) => s.toggleQuest);
  const toggleSubtask = useApp((s) => s.toggleSubtask);
  const [filter, setFilter] = useState<Filter>('active');
  const [query, setQuery] = useState('');

  const data = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = quests.filter((x) => {
      if (filter === 'active' && x.completedAt !== null) return false;
      if (filter === 'done' && x.completedAt === null) return false;
      return !q || x.title.toLowerCase().includes(q) || x.details.toLowerCase().includes(q);
    });
    return sortQuests(filtered, filter);
  }, [quests, filter, query]);

  const open = useCallback((id: string) => router.push({ pathname: '/quest/[id]', params: { id } }), [router]);
  const onToggle = useCallback((id: string) => { void toggleQuest(id); }, [toggleQuest]);
  const onSub = useCallback((id: string, d: boolean) => { void toggleSubtask(id, d); }, [toggleSubtask]);

  return (
    <Screen ambient="stars">
      <View style={{ paddingHorizontal: 16, gap: 12, marginBottom: 8 }}>
        <Txt variant="label" color={colors.cyan}>System // Quest board</Txt>
        <Segmented<Filter> value={filter} onChange={setFilter}
          options={[{ value: 'active', label: 'Active' }, { value: 'done', label: 'Cleared' }, { value: 'all', label: 'All' }]} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search quests…" placeholderTextColor={colors.faint}
          style={styles.search} autoCorrect={false} accessibilityLabel="Search quests" />
      </View>
      <FlatList
        data={data}
        keyExtractor={(q) => q.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad, paddingTop: 4 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <QuestRow quest={item} index={index} today={today} streak={stats?.currentStreak ?? 0}
            onToggle={onToggle} onOpen={open} onToggleSubtask={onSub} />
        )}
        ListEmptyComponent={
          <EmptyState title={query ? 'No matches' : filter === 'done' ? 'Nothing cleared yet' : 'The board is empty'}
            hint={query ? 'Try a different search.' : 'Post a quest with the + button.'} />
        }
      />
      <Fab label="New quest" onPress={() => router.push({ pathname: '/quest/[id]', params: { id: 'new' } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.card, 0.9),
    paddingHorizontal: 14, color: colors.text, fontFamily: fonts.bodySemi, fontSize: 16,
  },
});
