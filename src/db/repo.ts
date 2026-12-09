import { isCategory } from '@/logic/categories';
import { isValidDayKey, DayKey } from '@/logic/dates';
import { computeStreak } from '@/logic/streak';
import { isRank, levelFromXp, LevelInfo } from '@/logic/xp';
import type { Stats } from '@/logic/achievements';
import { newId } from '@/lib/id';
import {
  AchievementRecord, LOCAL_SETTING_PREFIX, FolderRecord, NoteRecord, PurchaseRecord, QuestRecord, SettingRecord, Snapshot, SubtaskRecord,
  SNAPSHOT_VERSION,
} from '@/logic/backup';
import type { Db, Folder, Note, Quest, QuestInput, Subtask, SubtaskInput } from './types';

type QuestRow = {
  id: string; title: string; details: string; rank: string; category: string;
  due_date: string | null; completed_at: number | null; completed_day: string | null;
  xp_awarded: number; created_at: number; updated_at: number; deleted_at: number | null;
};
type SubtaskRow = {
  id: string; quest_id: string; title: string; done: number; position: number;
  updated_at: number; deleted_at: number | null;
};
type NoteRow = {
  id: string; title: string; body: string; color: string; pinned: number; folder_id: string | null;
  created_at: number; updated_at: number; deleted_at: number | null;
};
type FolderRow = { id: string; name: string; created_at: number; updated_at: number; deleted_at: number | null };

const dayOrNull = (v: string | null): DayKey | null => (v && isValidDayKey(v) ? v : null);

function toSubtask(r: SubtaskRow): Subtask {
  return { id: r.id, questId: r.quest_id, title: r.title, done: r.done === 1, position: r.position };
}

function toQuest(r: QuestRow, subtasks: Subtask[]): Quest {
  return {
    id: r.id, title: r.title, details: r.details,
    rank: isRank(r.rank) ? r.rank : 'E',
    category: isCategory(r.category) ? r.category : 'life',
    dueDate: dayOrNull(r.due_date),
    completedAt: r.completed_at, completedDay: dayOrNull(r.completed_day),
    xpAwarded: r.xp_awarded, createdAt: r.created_at, updatedAt: r.updated_at, subtasks,
  };
}

/* ───────────────────────────── quests ───────────────────────────── */

export async function listQuests(db: Db): Promise<Quest[]> {
  const rows = await db.getAllAsync<QuestRow>(
    'SELECT * FROM quests WHERE deleted_at IS NULL ORDER BY created_at ASC, id ASC',
  );
  const subs = await db.getAllAsync<SubtaskRow>(
    'SELECT * FROM subtasks WHERE deleted_at IS NULL ORDER BY position ASC, id ASC',
  );
  const byQuest = new Map<string, Subtask[]>();
  for (const s of subs) {
    const list = byQuest.get(s.quest_id) ?? [];
    list.push(toSubtask(s));
    byQuest.set(s.quest_id, list);
  }
  return rows.map((r) => toQuest(r, byQuest.get(r.id) ?? []));
}

export async function getQuest(db: Db, id: string): Promise<Quest | null> {
  const r = await db.getFirstAsync<QuestRow>('SELECT * FROM quests WHERE id = ? AND deleted_at IS NULL', [id]);
  if (!r) return null;
  const subs = await db.getAllAsync<SubtaskRow>(
    'SELECT * FROM subtasks WHERE quest_id = ? AND deleted_at IS NULL ORDER BY position ASC, id ASC', [id],
  );
  return toQuest(r, subs.map(toSubtask));
}

async function writeSubtasks(db: Db, questId: string, items: SubtaskInput[], now: number) {
  const existing = await db.getAllAsync<{ id: string }>(
    'SELECT id FROM subtasks WHERE quest_id = ? AND deleted_at IS NULL', [questId],
  );
  const keep = new Set<string>();
  let position = 0;
  for (const item of items) {
    const title = item.title.trim();
    if (!title) continue;
    const id = item.id && existing.some((e) => e.id === item.id) ? item.id : newId(now);
    keep.add(id);
    await db.runAsync(
      `INSERT INTO subtasks (id, quest_id, title, done, position, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(id) DO UPDATE SET title = excluded.title, done = excluded.done,
         position = excluded.position, updated_at = excluded.updated_at, deleted_at = NULL`,
      [id, questId, title, item.done ? 1 : 0, position++, now],
    );
  }
  for (const e of existing) {
    if (!keep.has(e.id)) {
      await db.runAsync('UPDATE subtasks SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, e.id]);
    }
  }
}

export async function createQuest(db: Db, input: QuestInput, subtasks: SubtaskInput[], now: number): Promise<string> {
  const id = newId(now);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO quests (id, title, details, rank, category, due_date, completed_at, completed_day,
         xp_awarded, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, 0, ?, ?, NULL)`,
      [id, input.title.trim(), input.details, input.rank, input.category, input.dueDate, now, now],
    );
    await writeSubtasks(db, id, subtasks, now);
  });
  return id;
}

export async function updateQuest(
  db: Db, id: string, input: QuestInput, subtasks: SubtaskInput[], now: number,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE quests SET title = ?, details = ?, rank = ?, category = ?, due_date = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [input.title.trim(), input.details, input.rank, input.category, input.dueDate, now, id],
    );
    await writeSubtasks(db, id, subtasks, now);
  });
}

export async function deleteQuest(db: Db, id: string, now: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE quests SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    await db.runAsync(
      'UPDATE subtasks SET deleted_at = ?, updated_at = ? WHERE quest_id = ? AND deleted_at IS NULL', [now, now, id],
    );
  });
}

export async function markCompleted(db: Db, id: string, xp: number, now: number, day: DayKey): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE quests SET completed_at = ?, completed_day = ?, xp_awarded = ?, updated_at = ? WHERE id = ?`,
      [now, day, xp, now, id],
    );
    // Defeating the boss clears its remaining sub-quests.
    await db.runAsync(
      `UPDATE subtasks SET done = 1, updated_at = ? WHERE quest_id = ? AND deleted_at IS NULL AND done = 0`,
      [now, id],
    );
  });
}

export async function markIncomplete(db: Db, id: string, now: number): Promise<void> {
  await db.runAsync(
    `UPDATE quests SET completed_at = NULL, completed_day = NULL, xp_awarded = 0, updated_at = ? WHERE id = ?`,
    [now, id],
  );
}

export async function setSubtaskDone(db: Db, id: string, done: boolean, now: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE subtasks SET done = ?, updated_at = ? WHERE id = ?', [done ? 1 : 0, now, id]);
    await db.runAsync(
      'UPDATE quests SET updated_at = ? WHERE id = (SELECT quest_id FROM subtasks WHERE id = ?)', [now, id],
    );
  });
}

/* ───────────────────────────── notes ───────────────────────────── */

const toNote = (r: NoteRow): Note => ({
  id: r.id, title: r.title, body: r.body, color: r.color, pinned: r.pinned === 1, folderId: r.folder_id,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listNotes(db: Db): Promise<Note[]> {
  const rows = await db.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE deleted_at IS NULL ORDER BY pinned DESC, updated_at DESC, id ASC',
  );
  return rows.map(toNote);
}

export async function getNote(db: Db, id: string): Promise<Note | null> {
  const r = await db.getFirstAsync<NoteRow>('SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL', [id]);
  return r ? toNote(r) : null;
}

export type NoteInput = { title: string; body: string; color: string; pinned: boolean; folderId: string | null };

export async function createNote(db: Db, input: NoteInput, now: number): Promise<string> {
  const id = newId(now);
  await db.runAsync(
    `INSERT INTO notes (id, title, body, color, pinned, folder_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [id, input.title.trim(), input.body, input.color, input.pinned ? 1 : 0, input.folderId, now, now],
  );
  return id;
}

export async function updateNote(db: Db, id: string, input: NoteInput, now: number): Promise<void> {
  await db.runAsync(
    `UPDATE notes SET title = ?, body = ?, color = ?, pinned = ?, folder_id = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
    [input.title.trim(), input.body, input.color, input.pinned ? 1 : 0, input.folderId, now, id],
  );
}

export async function deleteNote(db: Db, id: string, now: number): Promise<void> {
  await db.runAsync('UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
}

/* ───────────────────────────── folders ───────────────────────────── */

const toFolder = (r: FolderRow): Folder => ({ id: r.id, name: r.name, createdAt: r.created_at, updatedAt: r.updated_at });

export async function listFolders(db: Db): Promise<Folder[]> {
  const rows = await db.getAllAsync<FolderRow>('SELECT * FROM folders WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE ASC, id ASC');
  return rows.map(toFolder);
}

export async function createFolder(db: Db, name: string, now: number): Promise<string> {
  const id = newId(now);
  await db.runAsync('INSERT INTO folders (id, name, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL)', [id, name.trim(), now, now]);
  return id;
}

export async function renameFolder(db: Db, id: string, name: string, now: number): Promise<void> {
  await db.runAsync('UPDATE folders SET name = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', [name.trim(), now, id]);
}

/** Deletes the folder only. Its notes are kept and move back to the top level. */
export async function deleteFolder(db: Db, id: string, now: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE notes SET folder_id = NULL, updated_at = ? WHERE folder_id = ?', [now, id]);
    await db.runAsync('UPDATE folders SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
  });
}

/* ───────────────────── settings, shop, achievements ───────────────────── */

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return r?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string, now: number): Promise<void> {
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now],
  );
}

export async function listUnlocked(db: Db): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ id: string; unlocked_at: number }>('SELECT id, unlocked_at FROM achievements');
  return Object.fromEntries(rows.map((r) => [r.id, r.unlocked_at]));
}

export async function unlock(db: Db, ids: string[], now: number): Promise<void> {
  for (const id of ids) {
    await db.runAsync('INSERT OR IGNORE INTO achievements (id, unlocked_at, updated_at) VALUES (?, ?, ?)', [id, now, now]);
  }
}

/* ───────────────────────────── stats ───────────────────────────── */

export type FullStats = Stats & {
  level: number;
  levelInfo: LevelInfo;
  completedDays: DayKey[];
  lastCompletionDay: DayKey | null;
};

export async function getStats(db: Db, today: DayKey): Promise<FullStats> {
  const done = await db.getAllAsync<{ rank: string; completed_day: string | null; xp_awarded: number; sub_count: number }>(
    `SELECT q.rank, q.completed_day, q.xp_awarded,
       (SELECT COUNT(1) FROM subtasks s WHERE s.quest_id = q.id AND s.deleted_at IS NULL) AS sub_count
     FROM quests q WHERE q.deleted_at IS NULL AND q.completed_at IS NOT NULL`,
  );
  const noteRow = await db.getFirstAsync<{ n: number }>('SELECT COUNT(1) AS n FROM notes WHERE deleted_at IS NULL');

  let totalXp = 0;
  let sRankCount = 0;
  let bossCount = 0;
  let completedToday = 0;
  const days: DayKey[] = [];
  for (const q of done) {
    totalXp += q.xp_awarded;
    if (q.rank === 'S') sRankCount++;
    if (q.sub_count > 0) bossCount++;
    const day = dayOrNull(q.completed_day);
    if (day) {
      days.push(day);
      if (day === today) completedToday++;
    }
  }
  const levelInfo = levelFromXp(totalXp);
  const streak = computeStreak(days, today);
  const sorted = [...new Set(days)].sort();
  return {
    totalXp, level: levelInfo.level, levelInfo,
    completedCount: done.length, currentStreak: streak.current, bestStreak: streak.best,
    sRankCount, bossCount, noteCount: noteRow?.n ?? 0, completedToday,
    completedDays: sorted, lastCompletionDay: sorted.length ? sorted[sorted.length - 1] : null,
  };
}

/* ───────────────────────────── backup ───────────────────────────── */

export async function exportSnapshot(db: Db, now: number): Promise<Snapshot> {
  const quests = await db.getAllAsync<QuestRow>('SELECT * FROM quests');
  const subtasks = await db.getAllAsync<SubtaskRow>('SELECT * FROM subtasks');
  const notes = await db.getAllAsync<NoteRow>('SELECT * FROM notes');
  const folders = await db.getAllAsync<FolderRow>('SELECT * FROM folders');
  const achievements = await db.getAllAsync<{ id: string; unlocked_at: number; updated_at: number }>('SELECT * FROM achievements');
  const purchases = await db.getAllAsync<{ item_id: string; cost: number; bought_at: number; updated_at: number }>('SELECT * FROM purchases');
  const settings = await db.getAllAsync<{ key: string; value: string; updated_at: number }>('SELECT * FROM settings');
  return {
    app: 'quest-log', version: SNAPSHOT_VERSION, exportedAt: now,
    quests: quests.map((r): QuestRecord => ({
      id: r.id, title: r.title, details: r.details, rank: r.rank, category: r.category, dueDate: r.due_date,
      completedAt: r.completed_at, completedDay: r.completed_day, xpAwarded: r.xp_awarded,
      createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at,
    })),
    subtasks: subtasks.map((r): SubtaskRecord => ({
      id: r.id, questId: r.quest_id, title: r.title, done: r.done === 1, position: r.position,
      updatedAt: r.updated_at, deletedAt: r.deleted_at,
    })),
    notes: notes.map((r): NoteRecord => ({
      id: r.id, title: r.title, body: r.body, color: r.color, pinned: r.pinned === 1, folderId: r.folder_id,
      createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at,
    })),
    folders: folders.map((r): FolderRecord => ({ id: r.id, name: r.name, createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at })),
    achievements: achievements.map((r): AchievementRecord => ({ id: r.id, unlockedAt: r.unlocked_at, updatedAt: r.updated_at })),
    purchases: purchases.map((r): PurchaseRecord => ({ itemId: r.item_id, cost: r.cost, boughtAt: r.bought_at, updatedAt: r.updated_at })),
    settings: settings.filter((r) => !r.key.startsWith(LOCAL_SETTING_PREFIX)).map((r): SettingRecord => ({ key: r.key, value: r.value, updatedAt: r.updated_at })),
  };
}

/** Writes a (already merged) snapshot into the database atomically. */
export async function applySnapshot(db: Db, s: Snapshot): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const q of s.quests) {
      await db.runAsync(
        `INSERT OR REPLACE INTO quests (id, title, details, rank, category, due_date, completed_at, completed_day,
           xp_awarded, created_at, updated_at, deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [q.id, q.title, q.details, q.rank, q.category, q.dueDate, q.completedAt, q.completedDay, q.xpAwarded,
          q.createdAt, q.updatedAt, q.deletedAt],
      );
    }
    for (const t of s.subtasks) {
      await db.runAsync(
        `INSERT OR REPLACE INTO subtasks (id, quest_id, title, done, position, updated_at, deleted_at)
         VALUES (?,?,?,?,?,?,?)`,
        [t.id, t.questId, t.title, t.done ? 1 : 0, t.position, t.updatedAt, t.deletedAt],
      );
    }
    for (const n of s.notes) {
      await db.runAsync(
        `INSERT OR REPLACE INTO notes (id, title, body, color, pinned, folder_id, created_at, updated_at, deleted_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [n.id, n.title, n.body, n.color, n.pinned ? 1 : 0, n.folderId, n.createdAt, n.updatedAt, n.deletedAt],
      );
    }
    for (const f of s.folders) {
      await db.runAsync('INSERT OR REPLACE INTO folders (id, name, created_at, updated_at, deleted_at) VALUES (?,?,?,?,?)', [f.id, f.name, f.createdAt, f.updatedAt, f.deletedAt]);
    }
    for (const a of s.achievements) {
      await db.runAsync('INSERT OR REPLACE INTO achievements (id, unlocked_at, updated_at) VALUES (?,?,?)', [a.id, a.unlockedAt, a.updatedAt]);
    }
    for (const p of s.purchases) {
      await db.runAsync('INSERT OR REPLACE INTO purchases (item_id, cost, bought_at, updated_at) VALUES (?,?,?,?)', [p.itemId, p.cost, p.boughtAt, p.updatedAt]);
    }
    for (const st of s.settings) {
      await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?,?,?)', [st.key, st.value, st.updatedAt]);
    }
  });
}
