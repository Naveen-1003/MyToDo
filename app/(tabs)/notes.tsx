import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { useApp } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { alpha, colors, fonts, radius } from '@/theme';

export default function NotesScreen() {
  const router = useRouter();
  const pad = useBottomPad(90);
  const notes = useApp((s) => s.notes);
  const [query, setQuery] = useState('');

  const data = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)) : notes;
  }, [notes, query]);

  return (
    <Screen ambient="fireflies">
      <View style={{ paddingHorizontal: 16, gap: 12, marginBottom: 8 }}>
        <Txt variant="label" color={colors.cyan}>System // Grimoire</Txt>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search notes…" placeholderTextColor={colors.faint}
          style={styles.search} autoCorrect={false} accessibilityLabel="Search notes" />
      </View>
      <FlatList
        data={data}
        numColumns={2}
        keyExtractor={(n) => n.id}
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad, paddingTop: 4, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 50).springify().damping(16)} layout={LinearTransition.springify()} style={{ flex: 1, maxWidth: '49%' }}>
            <Pressable onPress={() => router.push({ pathname: '/note/[id]', params: { id: item.id } })}
              accessibilityRole="button" accessibilityLabel={`Open note ${item.title || 'untitled'}`}
              style={[styles.card, { borderColor: alpha(item.color, 0.55), shadowColor: item.color }]}>
              <View style={[styles.bar, { backgroundColor: item.color }]} />
              <View style={styles.cardHead}>
                <Txt variant="body" numberOfLines={2} style={{ flex: 1, fontFamily: fonts.bodyBold }}>{item.title || 'Untitled'}</Txt>
                {item.pinned && <Txt variant="caption">📌</Txt>}
              </View>
              <Txt variant="caption" color={colors.muted} numberOfLines={5}>{item.body || 'Empty note'}</Txt>
            </Pressable>
          </Animated.View>
        )}
        ListEmptyComponent={<EmptyState title={query ? 'No matches' : 'Your grimoire is empty'} hint={query ? 'Try a different search.' : 'Tap + to jot down a thought.'} />}
      />
      <Fab label="New note" onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new' } })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.card, 0.9), paddingHorizontal: 14, color: colors.text, fontFamily: fonts.bodySemi, fontSize: 16 },
  card: { minHeight: 120, backgroundColor: alpha(colors.card, 0.78), borderRadius: radius.md, borderWidth: 1, padding: 12, paddingTop: 16, gap: 6, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  cardHead: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
});
