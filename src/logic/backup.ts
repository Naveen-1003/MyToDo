import { isValidDayKey } from './dates';
import { isCategory } from './categories';
import { isRank } from './xp';

export const SNAPSHOT_VERSION = 1;

export type QuestRecord = {
  id: string; title: string; details: string; rank: string; category: string;
  dueDate: string | null; completedAt: number | null; completedDay: string | null;
  xpAwarded: number; createdAt: number; updatedAt: number; deletedAt: number | null;
};
export type SubtaskRecord = {
  id: string; questId: string; title: string; done: boolean; position: number;
  updatedAt: number; deletedAt: number | null;
};
export type NoteRecord = {
  id: string; title: string; body: string; color: string; pinned: boolean; folderId: string | null;
  createdAt: number; updatedAt: number; deletedAt: number | null;
};
export type FolderRecord = { id: string; name: string; createdAt: number; updatedAt: number; deletedAt: number | null };
export type AchievementRecord = { id: string; unlockedAt: number; updatedAt: number };
export type PurchaseRecord = { itemId: string; cost: number; boughtAt: number; updatedAt: number };
export type SettingRecord = { key: string; value: string; updatedAt: number };

export type Snapshot = {
  app: 'quest-log';
  version: number;
  exportedAt: number;
  quests: QuestRecord[];
  subtasks: SubtaskRecord[];
  notes: NoteRecord[];
  /** Absent in backups made before folders existed. */
  folders: FolderRecord[];
  achievements: AchievementRecord[];
  purchases: PurchaseRecord[];
  settings: SettingRecord[];
};

export function emptySnapshot(now: number): Snapshot {
  return {
    app: 'quest-log', version: SNAPSHOT_VERSION, exportedAt: now,
    quests: [], subtasks: [], notes: [], folders: [], achievements: [], purchases: [], settings: [],
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numOrNull = (v: unknown): number | null => (isNum(v) ? v : null);
const strOrNull = (v: unknown): string | null => (isStr(v) ? v : null);

/**
 * Validates untrusted backup JSON (it comes from a file the user's Google account holds).
 * Malformed rows are dropped rather than failing the whole restore.
 */
export function parseSnapshot(raw: unknown): { snapshot: Snapshot; dropped: number } {
  if (!isObj(raw) || raw.app !== 'quest-log') throw new Error('Not a Quest Log backup.');
  if (!isNum(raw.version) || raw.version > SNAPSHOT_VERSION) {
    throw new Error('This backup was made by a newer version of the app.');
  }
  let dropped = 0;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const take = <T>(rows: unknown[], map: (r: Record<string, unknown>) => T | null): T[] => {
    const out: T[] = [];
    for (const r of rows) {
      const m = isObj(r) ? map(r) : null;
      if (m) out.push(m);
      else dropped++;
    }
    return out;
  };

  const quests = take<QuestRecord>(list(raw.quests), (r) => {
    if (!isStr(r.id) || !isStr(r.title) || !isNum(r.createdAt) || !isNum(r.updatedAt)) return null;
    const due = strOrNull(r.dueDate);
    const day = strOrNull(r.completedDay);
    return {
      id: r.id, title: r.title, details: isStr(r.details) ? r.details : '',
      rank: isRank(r.rank) ? r.rank : 'E', category: isCategory(r.category) ? r.category : 'life',
      dueDate: due && isValidDayKey(due) ? due : null,
      completedAt: numOrNull(r.completedAt),
      completedDay: day && isValidDayKey(day) ? day : null,
      xpAwarded: isNum(r.xpAwarded) ? Math.max(0, Math.floor(r.xpAwarded)) : 0,
      createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: numOrNull(r.deletedAt),
    };
  });
  const subtasks = take<SubtaskRecord>(list(raw.subtasks), (r) => {
    if (!isStr(r.id) || !isStr(r.questId) || !isStr(r.title) || !isNum(r.updatedAt)) return null;
    return {
      id: r.id, questId: r.questId, title: r.title, done: r.done === true,
      position: isNum(r.position) ? r.position : 0, updatedAt: r.updatedAt, deletedAt: numOrNull(r.deletedAt),
    };
  });
  const notes = take<NoteRecord>(list(raw.notes), (r) => {
    if (!isStr(r.id) || !isNum(r.createdAt) || !isNum(r.updatedAt)) return null;
    return {
      id: r.id, title: isStr(r.title) ? r.title : '', body: isStr(r.body) ? r.body : '',
      color: isStr(r.color) && /^#[0-9a-fA-F]{6}$/.test(r.color) ? r.color : '#22E4FF',
      pinned: r.pinned === true, folderId: strOrNull(r.folderId), createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: numOrNull(r.deletedAt),
    };
  });
  const folders = take<FolderRecord>(list(raw.folders), (r) =>
    isStr(r.id) && isStr(r.name) && isNum(r.createdAt) && isNum(r.updatedAt)
      ? { id: r.id, name: r.name, createdAt: r.createdAt, updatedAt: r.updatedAt, deletedAt: numOrNull(r.deletedAt) } : null);
  const achievements = take<AchievementRecord>(list(raw.achievements), (r) =>
    isStr(r.id) && isNum(r.unlockedAt) && isNum(r.updatedAt)
      ? { id: r.id, unlockedAt: r.unlockedAt, updatedAt: r.updatedAt } : null);
  const purchases = take<PurchaseRecord>(list(raw.purchases), (r) =>
    isStr(r.itemId) && isNum(r.cost) && isNum(r.boughtAt) && isNum(r.updatedAt)
      ? { itemId: r.itemId, cost: Math.max(0, r.cost), boughtAt: r.boughtAt, updatedAt: r.updatedAt } : null);
  const settings = take<SettingRecord>(list(raw.settings), (r) =>
    isStr(r.key) && isStr(r.value) && isNum(r.updatedAt)
      ? { key: r.key, value: r.value, updatedAt: r.updatedAt } : null);

  return {
    snapshot: {
      app: 'quest-log', version: SNAPSHOT_VERSION,
      exportedAt: isNum(raw.exportedAt) ? raw.exportedAt : 0,
      quests, subtasks, notes, folders, achievements, purchases, settings,
    },
    dropped,
  };
}

/** Per-record last-write-wins. Ties keep `local`, so merging is stable and idempotent. */
function mergeBy<T extends { updatedAt: number }>(local: T[], remote: T[], key: (r: T) => string): T[] {
  const map = new Map<string, T>();
  for (const r of local) map.set(key(r), r);
  for (const r of remote) {
    const existing = map.get(key(r));
    if (!existing || r.updatedAt > existing.updatedAt) map.set(key(r), r);
  }
  return Array.from(map.values());
}

export function mergeSnapshots(local: Snapshot, remote: Snapshot, now: number): Snapshot {
  return {
    app: 'quest-log',
    version: SNAPSHOT_VERSION,
    exportedAt: now,
    quests: mergeBy(local.quests, remote.quests, (r) => r.id),
    subtasks: mergeBy(local.subtasks, remote.subtasks, (r) => r.id),
    notes: mergeBy(local.notes, remote.notes, (r) => r.id),
    folders: mergeBy(local.folders, remote.folders, (r) => r.id),
    achievements: mergeBy(local.achievements, remote.achievements, (r) => r.id),
    purchases: mergeBy(local.purchases, remote.purchases, (r) => r.itemId),
    settings: mergeBy(local.settings, remote.settings, (r) => r.key),
  };
}

/* ───────────────────────── backup files ───────────────────────── */

/** Settings starting with this prefix describe this device only (e.g. the backup folder) and never travel in a backup. */
export const LOCAL_SETTING_PREFIX = 'local.';

export const BACKUP_FILE_PREFIX = 'quest-log-backup-';
/** Matches the files we create, with or without the extension the storage provider adds. */
export const BACKUP_FILE_PATTERN = /quest-log-backup-\d{4}-\d{2}-\d{2}(?:-\d{4})?(?:\.json)?$/;

const p2 = (n: number) => String(n).padStart(2, '0');

/** `quest-log-backup-2026-12-09-1432` (no extension; callers add .json where the platform does not). */
export function backupFileBase(d: Date): string {
  return `${BACKUP_FILE_PREFIX}${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}`;
}

export const AUTO_BACKUP_EVERY_DAYS = 7;
export const AUTO_BACKUP_KEEP = 8;
const DAY_MS = 86_400_000;

/** True when no automatic backup has ever run, or the last one is at least a week old (or from the future). */
export function isAutoBackupDue(lastAt: number | null, now: number, days = AUTO_BACKUP_EVERY_DAYS): boolean {
  if (lastAt === null || !Number.isFinite(lastAt)) return true;
  if (lastAt > now) return true; // clock went backwards; do not stay silent forever
  return now - lastAt >= days * DAY_MS;
}

/** Given the identifiers of files in the backup folder, returns the oldest ones beyond `keep` (names sort by date). */
export function backupsToPrune(ids: readonly string[], keep = AUTO_BACKUP_KEEP): string[] {
  const ours = ids
    .map((id) => ({ id, name: decodeURIComponent(id).split(/[/:]/).pop() ?? '' }))
    .filter((f) => BACKUP_FILE_PATTERN.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  return ours.slice(0, Math.max(0, ours.length - keep)).map((f) => f.id);
}

export type ImportSummary = { quests: number; notes: number; dropped: number };

/** Counts live (not deleted) quests and notes in a snapshot, for the "restored N quests" message. */
export function summarize(s: Snapshot, dropped: number): ImportSummary {
  return { quests: s.quests.filter((q) => q.deletedAt === null).length, notes: s.notes.filter((n) => n.deletedAt === null).length, dropped };
}
