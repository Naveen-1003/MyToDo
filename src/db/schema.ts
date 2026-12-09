import type { Db } from './types';

/**
 * Append-only list of migrations. `PRAGMA user_version` records how many have run,
 * so every migration executes exactly once, in order.
 */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE quests (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    rank TEXT NOT NULL DEFAULT 'E',
    category TEXT NOT NULL DEFAULT 'life',
    due_date TEXT,
    completed_at INTEGER,
    completed_day TEXT,
    xp_awarded INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX idx_quests_due ON quests (due_date);
  CREATE INDEX idx_quests_completed ON quests (completed_day);

  CREATE TABLE subtasks (
    id TEXT PRIMARY KEY NOT NULL,
    quest_id TEXT NOT NULL,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  CREATE INDEX idx_subtasks_quest ON subtasks (quest_id);

  CREATE TABLE notes (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#22E4FF',
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );

  CREATE TABLE achievements (
    id TEXT PRIMARY KEY NOT NULL,
    unlocked_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE purchases (
    item_id TEXT PRIMARY KEY NOT NULL,
    cost INTEGER NOT NULL,
    bought_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  `,
  // 2: note folders (one level). Notes keep working without one: folder_id NULL = not in a folder.
  `
  CREATE TABLE folders (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    deleted_at INTEGER
  );
  ALTER TABLE notes ADD COLUMN folder_id TEXT;
  `,
];

export async function migrate(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      // PRAGMA cannot take bound parameters; v is an integer we control.
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
