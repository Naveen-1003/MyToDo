import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useApp } from '@/store/useApp';
import { NOTE_COLORS, alpha, colors, fonts, radius } from '@/theme';
import * as fx from '@/lib/haptics';

export default function NoteEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === 'new';
  const existing = useApp((s) => s.notes.find((n) => n.id === id));
  const saveNote = useApp((s) => s.saveNote);
  const removeNote = useApp((s) => s.removeNote);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [color, setColor] = useState<string>(existing?.color ?? NOTE_COLORS[0]);
  const [pinned, setPinned] = useState(existing?.pinned ?? false);
  const [saving, setSaving] = useState(false);

  if (!isNew && !existing) {
    return (
      <Screen style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Txt variant="title">Note not found</Txt>
        <Pressable onPress={() => router.back()} style={styles.btn}><Txt variant="label" color={colors.cyan}>Back</Txt></Pressable>
      </Screen>
    );
  }

  const empty = title.trim() === '' && body.trim() === '';

  const save = async () => {
    if (saving) return;
    if (empty) { router.back(); return; } // nothing to keep
    setSaving(true);
    try {
      await saveNote(isNew ? null : id, { title, body, color, pinned });
      fx.success();
      router.back();
    } catch (e) {
      setSaving(false);
      Alert.alert('Could not save note', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const remove = () => {
    Alert.alert('Delete this note?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await removeNote(id); fx.warn(); router.back(); } },
    ]);
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Discard and close" hitSlop={10}><Txt variant="label" color={colors.muted}>Cancel</Txt></Pressable>
          <Txt variant="title">{isNew ? 'New note' : 'Edit note'}</Txt>
          <Pressable onPress={save} disabled={saving} accessibilityRole="button" accessibilityLabel="Save note" hitSlop={10}><Txt variant="label" color={colors.cyan}>Save</Txt></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
          <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={colors.faint} maxLength={120}
            style={[styles.title, { borderBottomColor: color }]} accessibilityLabel="Note title" autoFocus={isNew} />
          <TextInput value={body} onChangeText={setBody} placeholder="Write something…" placeholderTextColor={colors.faint} multiline
            textAlignVertical="top" style={styles.body} accessibilityLabel="Note body" />
          <View style={styles.swatches}>
            {NOTE_COLORS.map((c) => (
              <Pressable key={c} onPress={() => { fx.tap(); setColor(c); }} accessibilityRole="button" accessibilityLabel={`Colour ${c}`}
                style={[styles.swatch, { backgroundColor: c, borderWidth: color === c ? 3 : 0, shadowColor: c }]} />
            ))}
          </View>
          <Pressable onPress={() => { fx.tap(); setPinned((p) => !p); }} style={[styles.btn, pinned && { backgroundColor: alpha(colors.gold, 0.15), borderColor: colors.gold }]}
            accessibilityRole="switch" accessibilityState={{ checked: pinned }}>
            <Txt variant="label" color={pinned ? colors.gold : colors.muted}>{pinned ? '📌 Pinned' : 'Pin to top'}</Txt>
          </Pressable>
          {!isNew && (
            <Pressable onPress={remove} style={[styles.btn, { borderColor: alpha(colors.red, 0.6) }]} accessibilityRole="button">
              <Txt variant="label" color={colors.red}>Delete note</Txt>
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
  body: { minHeight: 240, fontFamily: fonts.bodySemi, fontSize: 17, color: colors.text, backgroundColor: alpha(colors.card, 0.8), borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14 },
  swatches: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  swatch: { width: 34, height: 34, borderRadius: 17, borderColor: colors.text, shadowOpacity: 0.8, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  btn: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
});
