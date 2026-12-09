import {
  AUTO_BACKUP_KEEP, backupFileBase, backupsToPrune, BACKUP_FILE_PATTERN, isAutoBackupDue, LOCAL_SETTING_PREFIX,
} from '@/logic/backup';

const DAY = 86_400_000;

describe('backup file helpers', () => {
  it('names files by local date and time', () => {
    expect(backupFileBase(new Date(2026, 11, 9, 14, 5))).toBe('quest-log-backup-2026-12-09-1405');
    expect(BACKUP_FILE_PATTERN.test('quest-log-backup-2026-12-09-1405.json')).toBe(true);
    expect(BACKUP_FILE_PATTERN.test('quest-log-backup-2026-12-09-1405')).toBe(true);
    expect(BACKUP_FILE_PATTERN.test('holiday-photo.jpg')).toBe(false);
  });

  it('is due when never run, after a week, or when the clock went backwards', () => {
    const now = 1_800_000_000_000;
    expect(isAutoBackupDue(null, now)).toBe(true);
    expect(isAutoBackupDue(now - 6 * DAY, now)).toBe(false);
    expect(isAutoBackupDue(now - 7 * DAY, now)).toBe(true);
    expect(isAutoBackupDue(now + DAY, now)).toBe(true);
    expect(isAutoBackupDue(Number.NaN, now)).toBe(true);
  });

  it('prunes only our own oldest backups and never other files', () => {
    const mk = (d: number) => `content://tree/primary%3ABackups/document/primary%3ABackups%2Fquest-log-backup-2026-12-${String(d).padStart(2, '0')}-0900.json`;
    const ids = [mk(5), mk(1), mk(3), mk(2), mk(4), 'content://tree/x/document/x%2Fnotes.txt'];
    expect(backupsToPrune(ids, 3)).toEqual([mk(1), mk(2)]);
    expect(backupsToPrune(ids, 10)).toEqual([]);
    expect(backupsToPrune(ids, 0)).toHaveLength(5);
    expect(AUTO_BACKUP_KEEP).toBeGreaterThan(1);
  });

  it('marks device-only settings with a prefix', () => {
    expect('local.autoBackupDir'.startsWith(LOCAL_SETTING_PREFIX)).toBe(true);
  });
});
