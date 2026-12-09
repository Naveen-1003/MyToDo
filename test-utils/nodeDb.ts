import { DatabaseSync } from 'node:sqlite';
import type { Db, SqlParam } from '@/db/types';

/** Test adapter: runs the app's real SQL on an in-memory SQLite via Node's built-in driver. */
export function createTestDb(): Db & { close(): void } {
  const sqlite = new DatabaseSync(':memory:');
  let depth = 0;
  return {
    async execAsync(sql) { sqlite.exec(sql); },
    async runAsync(sql, params: SqlParam[] = []) { return sqlite.prepare(sql).run(...params); },
    async getAllAsync<T>(sql: string, params: SqlParam[] = []) { return sqlite.prepare(sql).all(...params) as T[]; },
    async getFirstAsync<T>(sql: string, params: SqlParam[] = []) {
      return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async withTransactionAsync(task) {
      if (depth > 0) { await task(); return; }
      depth++;
      sqlite.exec('BEGIN');
      try { await task(); sqlite.exec('COMMIT'); }
      catch (e) { sqlite.exec('ROLLBACK'); throw e; }
      finally { depth--; }
    },
    close() { sqlite.close(); },
  };
}
