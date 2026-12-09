import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { EmptyState } from '@/components/EmptyState';
import { Fab } from '@/components/Fab';
import { FolderNameModal } from '@/components/FolderNameModal';
import { useApp } from '@/store/useApp';
import { useBottomPad } from '@/hooks/useBottomPad';
import { folderNameTaken, noteCounts, notesAt, effectiveFolderId } from '@/logic/folders';
import { alpha, colors, fonts, radius } from '@/theme';
import * as fx from '@/lib/haptics';

type NameDialog = { mode: 'new' } | { mode: 'rename' } | null;

export default function NotesScreen() {
  const router = useRouter();
  const pad = useBottomPad(90);
  const notes = useApp((s) => s.notes);
  const folders = useApp((s) => s.folders);
  const saveFolder = useApp((s) => s.saveFolder);
  const removeFolder = useApp((s) => s.removeFolder);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<NameDialog>(null);

  // If the open folder disappears (deleted here or by a restored backup) `open` becomes null: back to the top level.
  const open = openId ? folders.find((f) => f.id === openId) ?? null : null;

  // Hardware back closes the folder first instead of leaving the screen.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpenId(null); return true; });
    return () => sub.remove();
  }, [open]);

  const searching = query.trim() !== '';
  const counts = useMemo(() => noteCounts(notes, folders), [notes, folders]);
  const data = useMemo(() => {
    if (searching) {
      const q = query.trim().toLowerCase();
      return notes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q));
    }
    return notesAt(notes, folders, open ? open.id : null);
  }, [notes, folders, query, searching, open]);

  const folderName = useCallback((id: string | null) => folders.find((f) => f.id === id)?.name ?? null, [folders]);

  const confirmDelete = () => {
    if (!open) return;
    const n = counts[open.id] ?? 0;
    Alert.alert(`Delete folder “${open.name}”?`,
      n > 0 ? (n === 1 ? 'Its 1 note is kept and moves back to your main list.' : `Its ${n} notes are kept and move back to your main list.`) : 'The folder is empty.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete folder', style: 'destructive', onPress: () => { void removeFolder(open.id); setOpenId(null); fx.warn(); } },
      ]);
  };

  const header = (
    <View style={{ gap: 10, paddingBottom: 6 }}>
      {open && !searching && (
        <View style={styles.folderBar}>
          <Pressable onPress={() => { fx.tap(); setOpenId(null); }} accessibilityRole="button" accessibilityLabel="Back to all notes" hitSlop={8} style={styles.back}>
            <Txt variant="title" color={colors.cyan}>‹</Txt>
          </Pressable>
          <Txt variant="title" numberOfLines={1} style={{ flex: 1 }}>📂 {open.name}</Txt>
          <Pressable onPress={() => { fx.tap(); setDialog({ mode: 'rename' }); }} accessibilityRole="button" accessibilityLabel="Rename folder" style={styles.pill}>
            <Txt variant="label" color={colors.cyan}>Rename</Txt>
          </Pressable>
          <Pressable onPress={confirmDelete} accessibilityRole="button" accessibilityLabel="Delete folder" style={[styles.pill, { borderColor: alpha(colors.red, 0.6) }]}>
            <Txt variant="label" color={colors.red}>Delete</Txt>
          </Pressable>
        </View>
      )}
      {!open && !searching && folders.map((f) => (
        <Pressable key={f.id} onPress={() => { fx.tap(); setOpenId(f.id); }} accessibilityRole="button"
          accessibilityLabel={`Open folder ${f.name}, ${counts[f.id] ?? 0} notes`} style={styles.folder}>
          <Txt variant="title">📁</Txt>
          <View style={{ flex: 1 }}>
            <Txt variant="body" numberOfLines={1} style={{ fontFamily: fonts.bodyBold }}>{f.name}</Txt>
            <Txt variant="caption" color={colors.muted}>{counts[f.id] ?? 0} {(counts[f.id] ?? 0) === 1 ? 'note' : 'notes'}</Txt>
          </View>
          <Txt variant="title" color={colors.faint}>›</Txt>
        </Pressable>
      ))}
    </View>
  );

  const emptyTitle = searching ? 'No matches' : open ? 'This folder is empty' : folders.length > 0 ? 'No loose notes' : 'Your grimoire is empty';
  const emptyHint = searching ? 'Try a different search.'
    : open ? 'Tap + to add a note here, or move a note in from its editor.'
      : folders.length > 0 ? 'Tap + to jot down a thought.' : 'Tap + to jot down a thought, or make a folder to organise them.';

  return (
    <Screen ambient="fireflies">
      <View style={{ paddingHorizontal: 16, gap: 12, marginBottom: 8 }}>
        <View style={styles.titleRow}>
          <Txt variant="label" color={colors.cyan}>System // Grimoire</Txt>
          <Pressable onPress={() => { fx.tap(); setDialog({ mode: 'new' }); }} accessibilityRole="button" accessibilityLabel="New folder" style={styles.pill}>
            <Txt variant="label" color={colors.cyan}>＋ Folder</Txt>
          </Pressable>
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search all notes…" placeholderTextColor={colors.faint}
          style={styles.search} autoCorrect={false} accessibilityLabel="Search notes" />
      </View>
      <FlatList
        data={data}
        numColumns={2}
        keyExtractor={(n) => n.id}
        columnWrapperStyle={{ gap: 10 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: pad, paddingTop: 4, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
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
              {searching && effectiveFolderId(item, folders) && (
                <Txt variant="caption" color={colors.cyan} numberOfLines={1}>📁 {folderName(effectiveFolderId(item, folders))}</Txt>
              )}
              <Txt variant="caption" color={colors.muted} numberOfLines={5}>{item.body || 'Empty note'}</Txt>
            </Pressable>
          </Animated.View>
        )}
        ListEmptyComponent={<EmptyState title={emptyTitle} hint={emptyHint} />}
      />
      <Fab label="New note" onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new', ...(open ? { folder: open.id } : {}) } })} />

      <FolderNameModal
        visible={dialog !== null}
        title={dialog?.mode === 'rename' ? 'Rename folder' : 'New folder'}
        initial={dialog?.mode === 'rename' && open ? open.name : ''}
        taken={(n) => folderNameTaken(folders, n, dialog?.mode === 'rename' ? open?.id ?? null : null)}
        onClose={() => setDialog(null)}
        onSave={async (name) => {
          const mode = dialog?.mode;
          setDialog(null);
          if (mode === 'rename' && open) await saveFolder(open.id, name);
          else { const id = await saveFolder(null, name); setQuery(''); setOpenId(id); }
          fx.success();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, borderWidth: 1, borderColor: alpha(colors.cyan, 0.5) },
  search: { height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.card, 0.9), paddingHorizontal: 14, color: colors.text, fontFamily: fonts.bodySemi, fontSize: 16 },
  folderBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  folder: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: alpha(colors.gold, 0.5), backgroundColor: alpha(colors.card, 0.78) },
  card: { minHeight: 120, backgroundColor: alpha(colors.card, 0.78), borderRadius: radius.md, borderWidth: 1, padding: 12, paddingTop: 16, gap: 6, overflow: 'hidden' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  cardHead: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
});
