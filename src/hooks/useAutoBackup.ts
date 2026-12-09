import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useApp } from '@/store/useApp';
import { writeBackupToFolder } from '@/lib/backupFiles';
import { AUTO_BACKUP_KEEP, isAutoBackupDue } from '@/logic/backup';

let running = false;

/** Exports now if automatic backup is on and one is due. Exported for the "Back up now" button. */
export async function runAutoBackup(force = false): Promise<'saved' | 'skipped' | 'failed'> {
  const s = useApp.getState();
  const { enabled, dirUri, lastAt } = s.autoBackup;
  if (running || !s.ready || !enabled || !dirUri) return 'skipped';
  if (!force && !isAutoBackupDue(lastAt, Date.now())) return 'skipped';
  running = true;
  try {
    const { base, json } = await s.exportData();
    await writeBackupToFolder(dirUri, base, json, AUTO_BACKUP_KEEP);
    await useApp.getState().setAutoBackup({ lastAt: Date.now() });
    return 'saved';
  } catch (e) {
    console.warn('[backup] automatic backup failed:', e);
    return 'failed';
  } finally {
    running = false;
  }
}

/**
 * Weekly automatic export. Android does not let apps run exactly on schedule while closed, so the check happens
 * whenever the app opens or comes back to the foreground: if a week has passed, it saves a backup right then.
 */
export function useAutoBackup(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const soon = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { void runAutoBackup(); }, 4000); };
    soon();
    const unsub = useApp.subscribe((state, prev) => {
      if (state.ready !== prev.ready || state.autoBackup.enabled !== prev.autoBackup.enabled) soon();
    });
    const app = AppState.addEventListener('change', (n) => { if (n === 'active') soon(); });
    return () => { if (timer) clearTimeout(timer); unsub(); app.remove(); };
  }, []);
}
