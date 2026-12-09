import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { GlowCard } from './GlowCard';
import { Txt } from './Txt';
import { useApp } from '@/store/useApp';
import { chooseBackupFolder, pickBackup, shareBackup } from '@/lib/backupFiles';
import { runAutoBackup } from '@/hooks/useAutoBackup';
import { alpha, colors, radius } from '@/theme';

const folderLabel = (uri: string | null) => {
  if (!uri) return '';
  const tail = decodeURIComponent(uri).split(/[/:]/).filter(Boolean).pop();
  return tail || 'chosen folder';
};

/** Export / import your data, plus a weekly automatic export into a folder that outlives the app. */
export function BackupCard() {
  const auto = useApp((s) => s.autoBackup);
  const exportData = useApp((s) => s.exportData);
  const importData = useApp((s) => s.importData);
  const setAutoBackup = useApp((s) => s.setAutoBackup);
  const [busy, setBusy] = useState<'export' | 'import' | 'auto' | null>(null);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);

  const say = (text: string, ok = true) => setNote({ text, ok });

  const doExport = async () => {
    setBusy('export'); setNote(null);
    try {
      const { base, json } = await exportData();
      const r = await shareBackup(base, json);
      if (r === 'unavailable') say('Sharing is not available on this device.', false);
    } catch (e) {
      say(`Export failed: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally { setBusy(null); }
  };

  const doImport = async () => {
    setBusy('import'); setNote(null);
    try {
      const raw = await pickBackup();
      if (raw === null) return;
      const r = await importData(raw);
      say(`Restored. This backup has ${r.quests} ${r.quests === 1 ? 'quest' : 'quests'} and ${r.notes} ${r.notes === 1 ? 'note' : 'notes'}${r.dropped ? ` (${r.dropped} damaged ${r.dropped === 1 ? 'entry was' : 'entries were'} skipped)` : ''}.`);
    } catch (e) {
      say(e instanceof Error ? e.message : 'Could not read that file.', false);
    } finally { setBusy(null); }
  };

  const confirmImport = () => {
    Alert.alert('Import a backup?', 'It is merged with what is on this phone. For anything that exists in both, the most recently edited copy wins.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Choose file', onPress: () => { void doImport(); } },
    ]);
  };

  const pickFolder = async () => {
    setBusy('auto'); setNote(null);
    try {
      const dir = await chooseBackupFolder();
      if (!dir) return;
      await setAutoBackup({ dirUri: dir, enabled: true, lastAt: null });
      const r = await runAutoBackup(true);
      say(r === 'saved' ? 'Automatic backup is on. First backup saved.' : 'Folder saved, but the first backup failed. Try "Back up now".', r === 'saved');
    } catch (e) {
      say(`Could not use that folder: ${e instanceof Error ? e.message : String(e)}`, false);
    } finally { setBusy(null); }
  };

  const toggleAuto = async () => {
    if (!auto.dirUri) { await pickFolder(); return; }
    await setAutoBackup({ enabled: !auto.enabled });
  };

  const backUpNow = async () => {
    setBusy('auto'); setNote(null);
    const r = await runAutoBackup(true);
    say(r === 'saved' ? 'Backup saved to your folder.' : 'Could not save to that folder. Pick the folder again.', r === 'saved');
    setBusy(null);
  };

  return (
    <GlowCard glow={colors.green}>
      <Txt variant="title">Backup</Txt>
      <Txt variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
        Save your quests, notes and progress to a file, or restore them from one. Backups are plain text, so keep them somewhere private.
      </Txt>

      <View style={styles.row}>
        <Pressable onPress={() => { void doExport(); }} disabled={busy !== null} accessibilityRole="button" style={[styles.btn, busy && { opacity: 0.6 }]}>
          <Txt variant="label" color={colors.green}>⬆ Export</Txt>
        </Pressable>
        <Pressable onPress={confirmImport} disabled={busy !== null} accessibilityRole="button" style={[styles.btn, busy && { opacity: 0.6 }]}>
          <Txt variant="label" color={colors.cyan}>⬇ Import</Txt>
        </Pressable>
      </View>

      <View style={styles.divider} />
      <View style={styles.between}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Txt variant="label" color={colors.text}>Weekly automatic export</Txt>
          <Txt variant="caption" color={colors.muted}>Saves a file to a folder you choose. It stays on your phone even if the app is deleted.</Txt>
        </View>
        <Pressable onPress={() => { void toggleAuto(); }} disabled={busy !== null} accessibilityRole="switch" accessibilityState={{ checked: auto.enabled }} style={styles.btn}>
          <Txt variant="label" color={auto.enabled ? colors.green : colors.muted}>{auto.enabled ? 'On' : 'Off'}</Txt>
        </Pressable>
      </View>

      {auto.dirUri && (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Txt variant="caption" color={colors.muted}>
            Folder: {folderLabel(auto.dirUri)} · {auto.lastAt ? `last backup ${new Date(auto.lastAt).toLocaleDateString()}` : 'no backup yet'}
          </Txt>
          <View style={styles.row}>
            <Pressable onPress={() => { void backUpNow(); }} disabled={busy !== null || !auto.enabled} accessibilityRole="button" style={[styles.btn, (!auto.enabled || busy) && { opacity: 0.5 }]}>
              <Txt variant="label" color={colors.green}>Back up now</Txt>
            </Pressable>
            <Pressable onPress={() => { void pickFolder(); }} disabled={busy !== null} accessibilityRole="button" style={styles.btn}>
              <Txt variant="label" color={colors.muted}>Change folder</Txt>
            </Pressable>
          </View>
        </View>
      )}
      {!auto.dirUri && (
        <Txt variant="caption" color={colors.faint} style={{ marginTop: 6 }}>
          Tip: in the folder picker, make a new folder (for example “Quest Log Backups”) and tap “Use this folder”.
        </Txt>
      )}

      {note && (
        <View style={[styles.note, { borderColor: alpha(note.ok ? colors.green : colors.red, 0.5), backgroundColor: alpha(note.ok ? colors.green : colors.red, 0.08) }]}>
          <Txt variant="caption" color={note.ok ? colors.green : colors.red}>{note.text}</Txt>
        </View>
      )}
    </GlowCard>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  divider: { height: 1, backgroundColor: alpha('#FFFFFF', 0.08), marginVertical: 14 },
  btn: { flex: 0, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  note: { marginTop: 10, padding: 10, borderRadius: radius.md, borderWidth: 1 },
});
