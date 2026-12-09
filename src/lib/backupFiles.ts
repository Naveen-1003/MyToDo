import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { backupsToPrune } from '@/logic/backup';

const { StorageAccessFramework: SAF } = FileSystem;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

/** Writes the backup to a temporary file and opens the Android share sheet so the user can save it anywhere. */
export async function shareBackup(base: string, json: string): Promise<'shared' | 'unavailable'> {
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  const uri = `${FileSystem.cacheDirectory}${base}.json`;
  await FileSystem.writeAsStringAsync(uri, json, { encoding: FileSystem.EncodingType.UTF8 });
  await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Save your Quest Log backup', UTI: 'public.json' });
  return 'shared';
}

/** Lets the user pick a backup file and returns its parsed JSON, or null if they cancelled. */
export async function pickBackup(): Promise<unknown | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  if (typeof asset.size === 'number' && asset.size > MAX_IMPORT_BYTES) throw new Error('That file is too large to be a Quest Log backup.');
  const text = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error('That file is not a valid Quest Log backup.');
  }
}

/**
 * Asks the user to choose a folder (a one-off system picker). The folder lives in shared storage, so it and
 * the backups inside it survive uninstalling the app. Returns its URI, or null if they cancelled.
 */
export async function chooseBackupFolder(): Promise<string | null> {
  const res = await SAF.requestDirectoryPermissionsAsync();
  return res.granted ? res.directoryUri : null;
}

/** Saves `json` as a new file in the chosen folder, then trims old backups so only the newest few remain. */
export async function writeBackupToFolder(dirUri: string, base: string, json: string, keep: number): Promise<void> {
  const fileUri = await SAF.createFileAsync(dirUri, base, 'application/json');
  await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
  try {
    const ids = await SAF.readDirectoryAsync(dirUri);
    for (const old of backupsToPrune(ids, keep)) await FileSystem.deleteAsync(old, { idempotent: true });
  } catch (e) {
    console.warn('[backup] could not tidy old backups:', e); // the new backup is saved; tidying is best-effort
  }
}
