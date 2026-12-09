/** @jest-environment node */
import { createTestDb } from '../test-utils/nodeDb';
import { migrate } from '@/db/schema';
import * as repo from '@/db/repo';
import { BACKUP_FILE_NAME, DriveError, findBackup, syncNow, TokenProvider, uploadBackup } from '@/sync/drive';
import { emptySnapshot } from '@/logic/backup';

const T0 = Date.UTC(2026, 5, 10, 12);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const auth = (tokens: string[]): TokenProvider & { invalidated: string[] } => {
  const invalidated: string[] = [];
  let i = 0;
  return {
    invalidated,
    getAccessToken: async () => tokens[Math.min(i++, tokens.length - 1)],
    invalidate: async (t) => { invalidated.push(t); },
  };
};

describe('drive client', () => {
  it('finds nothing when no backup exists', async () => {
    const f = jest.fn(async () => json({ files: [] })) as unknown as typeof fetch;
    expect(await findBackup('tok', f)).toBeNull();
    const url = (f as unknown as jest.Mock).mock.calls[0][0] as string;
    expect(url).toContain('spaces=appDataFolder');
    expect(decodeURIComponent(url)).toContain(BACKUP_FILE_NAME);
  });

  it('creates with multipart into appDataFolder and updates with PATCH', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return json({ id: 'F1' }); }) as unknown as typeof fetch;
    expect(await uploadBackup('tok', emptySnapshot(1), null, f)).toBe('F1');
    expect(calls[0].init.method).toBe('POST');
    expect(String(calls[0].init.body)).toContain('"parents":["appDataFolder"]');
    expect(await uploadBackup('tok', emptySnapshot(1), 'F1', f)).toBe('F1');
    expect(calls[1].init.method).toBe('PATCH');
    expect(calls[1].url).toContain('/files/F1');
  });
});

describe('syncNow', () => {
  it('uploads a fresh backup when none exists', async () => {
    const db = createTestDb(); await migrate(db);
    await repo.createQuest(db, { title: 'q', details: '', rank: 'E', category: 'life', dueDate: null }, [], T0);
    const seen: string[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      seen.push(`${init?.method ?? 'GET'} ${url.split('?')[0]}`);
      return url.includes('/upload/') ? json({ id: 'NEW' }) : json({ files: [] });
    }) as unknown as typeof fetch;
    const report = await syncNow(db, auth(['t1']), T0, f);
    expect(report).toMatchObject({ downloaded: false, uploaded: true });
    expect(seen.some((s) => s.startsWith('POST'))).toBe(true);
    db.close();
  });

  it('merges a remote backup into local data, then uploads the union', async () => {
    const db = createTestDb(); await migrate(db);
    await repo.createQuest(db, { title: 'local', details: '', rank: 'E', category: 'life', dueDate: null }, [], T0);
    const remote = emptySnapshot(T0);
    remote.quests.push({
      id: 'r1', title: 'remote', details: '', rank: 'A', category: 'work', dueDate: null, completedAt: null,
      completedDay: null, xpAwarded: 0, createdAt: T0, updatedAt: T0 + 5, deletedAt: null,
    });
    let uploaded: { quests: unknown[] } | null = null;
    const f = (async (url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') { uploaded = JSON.parse(String(init.body)); return json({ id: 'F' }); }
      if (url.includes('alt=media')) return json(remote);
      return json({ files: [{ id: 'F' }] });
    }) as unknown as typeof fetch;
    const report = await syncNow(db, auth(['t']), T0 + 10, f);
    expect(report.downloaded).toBe(true);
    expect((await repo.listQuests(db)).map((q) => q.title).sort()).toEqual(['local', 'remote']);
    expect(uploaded!.quests).toHaveLength(2);
    db.close();
  });

  it('retries once with a fresh token after a 401', async () => {
    const db = createTestDb(); await migrate(db);
    const a = auth(['stale', 'fresh']);
    const f = (async (url: string, init?: RequestInit) => {
      const bearer = (init?.headers as Record<string, string>)?.Authorization;
      if (bearer === 'Bearer stale') return new Response('expired', { status: 401 });
      return url.includes('/upload/') ? json({ id: 'X' }) : json({ files: [] });
    }) as unknown as typeof fetch;
    await expect(syncNow(db, a, T0, f)).resolves.toMatchObject({ uploaded: true });
    expect(a.invalidated).toEqual(['stale']);
    db.close();
  });

  it('surfaces non-auth errors and leaves local data untouched', async () => {
    const db = createTestDb(); await migrate(db);
    await repo.createQuest(db, { title: 'keep', details: '', rank: 'E', category: 'life', dueDate: null }, [], T0);
    const f = (async () => new Response('boom', { status: 500 })) as unknown as typeof fetch;
    await expect(syncNow(db, auth(['t']), T0, f)).rejects.toBeInstanceOf(DriveError);
    expect(await repo.listQuests(db)).toHaveLength(1);
    db.close();
  });

  it('rejects a corrupted remote file without touching local data', async () => {
    const db = createTestDb(); await migrate(db);
    await repo.createQuest(db, { title: 'keep', details: '', rank: 'E', category: 'life', dueDate: null }, [], T0);
    const f = (async (url: string) => url.includes('alt=media') ? json({ hello: 'world' }) : json({ files: [{ id: 'F' }] })) as unknown as typeof fetch;
    await expect(syncNow(db, auth(['t']), T0, f)).rejects.toThrow(/Not a Quest Log backup/);
    expect(await repo.listQuests(db)).toHaveLength(1);
    db.close();
  });
});
