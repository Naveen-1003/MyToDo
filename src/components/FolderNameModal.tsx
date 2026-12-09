import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Txt } from './Txt';
import { cleanFolderName, MAX_FOLDER_NAME } from '@/logic/folders';
import { alpha, colors, fonts, radius } from '@/theme';

/** Small dialog to name a new folder or rename one. `taken` reports whether a name is already in use. */
export function FolderNameModal({ visible, title, initial, taken, onSave, onClose }: {
  visible: boolean; title: string; initial: string; taken: (name: string) => boolean;
  onSave: (name: string) => void; onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* Mounted only while open, so the text field starts from `initial` every time. */}
      <Sheet title={title} initial={initial} taken={taken} onSave={onSave} onClose={onClose} />
    </Modal>
  );
}

function Sheet({ title, initial, taken, onSave, onClose }: {
  title: string; initial: string; taken: (name: string) => boolean; onSave: (name: string) => void; onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const clean = cleanFolderName(name);
  const dupe = clean !== '' && taken(clean);
  const ok = clean !== '' && !dupe;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Txt variant="title">{title}</Txt>
          <TextInput value={name} onChangeText={setName} placeholder="Folder name" placeholderTextColor={colors.faint}
            maxLength={MAX_FOLDER_NAME} autoFocus autoCorrect={false} style={styles.input} accessibilityLabel="Folder name"
            onSubmitEditing={() => { if (ok) onSave(clean); }} returnKeyType="done" />
          {dupe && <Txt variant="caption" color={colors.red}>You already have a folder with that name.</Txt>}
          <View style={styles.row}>
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.btn}><Txt variant="label" color={colors.muted}>Cancel</Txt></Pressable>
            <Pressable onPress={() => { if (ok) onSave(clean); }} disabled={!ok} accessibilityRole="button" accessibilityLabel="Save folder"
              style={[styles.btn, styles.save, !ok && { opacity: 0.4 }]}>
              <Txt variant="label" color={colors.bg}>Save</Txt>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: alpha(colors.cyan, 0.4), padding: 16, gap: 12 },
  input: { height: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: alpha(colors.bg, 0.6), paddingHorizontal: 14, color: colors.text, fontFamily: fonts.bodySemi, fontSize: 17 },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  btn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  save: { backgroundColor: colors.cyan, borderColor: colors.cyan },
});
