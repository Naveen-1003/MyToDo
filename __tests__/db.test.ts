/** @jest-environment node */
import { createTestDb } from '../test-utils/nodeDb';
import { migrate, MIGRATIONS } from '@/db/schema';
import * as repo from '@/db/repo';
import { completeQuest, equip, uncompleteQuest } from '@/db/service';
import { emptySnapshot, mergeSnapshots, parseSnapshot } from '@/logic/backup';
import { toDayKey } from '@/logic/dates';

const T0 = new Date(2026, 5, 10, 12, 0, 0).getTime(); // 2026-06-10 noon
const DAY = 86_400_000;
const input = (over: Partial<Parameters<typeof repo.createQuest>[1]> = {}) => ({
  title: 'Slay slime', details: '', rank: 'C' as const, category: 'fun' as const, dueDate: '2026-06-10', ...over,
});

let db: ReturnType<typeof createTestDb>;
beforeEach(async () => { db = createTestDb(); await migrate(db); });
afterEach(() => db.close());

describe('migrations', () => {
  it('is idempotent and records the version', async () => {
    await migrate(db);
    await migrate(db);
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(MIGRATIONS.length);
  });
});

describe('quests', () => {
  it('creates, lists and updates with sub-quests', async () => {
    const id = await repo.createQuest(db, input(), [{ title: 'a', done: false }, { title: '  ', done: false }, { title: 'b', done: true }], T0);
    let q = await repo.getQuest(db, id);
    expect(q?.title).toBe('Slay slime');
    expect(q?.subtasks.map((s) => s.title)).toEqual(['a', 'b']); // blank dropped, order kept
    expect(q?.subtasks[1].done).toBe(true);

    await repo.updateQuest(db, id, input({ title: 'Slay dragon', rank: 'S' }), [{ id: q!.subtasks[0].id, title: 'a2', done: true }], T0 + 1000);
    q = await repo.getQuest(db, id);
    expect(q?.title).toBe('Slay dragon');
    expect(q?.rank).toBe('S');
    expect(q?.subtasks.map((s) => s.title)).toEqual(['a2']); // b removed
    expect((await repo.listQuests(db))).toHaveLength(1);
  });

  it('soft-deletes quests and their sub-quests', async () => {
    const id = await repo.createQuest(db, input(), [{ title: 'a', done: false }], T0);
    await repo.deleteQuest(db, id, T0 + 5);
    expect(await repo.listQuests(db)).toHaveLength(0);
    expect(await repo.getQuest(db, id)).toBeNull();
    const rows = await db.getAllAsync('SELECT * FROM subtasks WHERE deleted_at IS NOT NULL');
    expect(rows).toHaveLength(1);
  });

  it('toggles a sub-quest and bumps the parent', async () => {
    const id = await repo.createQuest(db, input(), [{ title: 'a', done: false }], T0);
    const q = (await repo.getQuest(db, id))!;
    await repo.setSubtaskDone(db, q.subtasks[0].id, true, T0 + 50);
    const q2 = (await repo.getQuest(db, id))!;
    expect(q2.subtasks[0].done).toBe(true);
    expect(q2.updatedAt).toBe(T0 + 50);
  });
});

describe('completion, xp, streaks, achievements', () => {
  it('awards xp once and ignores double completion', async () => {
    const id = await repo.createQuest(db, input({ rank: 'C' }), [], T0);
    const r = await completeQuest(db, id, T0);
    expect(r?.xpGained).toBe(35);
    expect(r?.newAchievements).toContain('first-blood');
    expect(await completeQuest(db, id, T0 + 10)).toBeNull();
    const stats = await repo.getStats(db, '2026-06-10');
    expect(stats.totalXp).toBe(35);
    expect(stats.currentStreak).toBe(1);
  });

  it('pays the boss bonus and clears sub-quests', async () => {
    const id = await repo.createQuest(db, input({ rank: 'B' }), [{ title: 'x', done: false }], T0);
    const r = await completeQuest(db, id, T0);
    expect(r?.wasBoss).toBe(true);
    expect(r?.xpGained).toBe(83); // 55 * 1.5 = 82.5
    expect((await repo.getQuest(db, id))!.subtasks[0].done).toBe(true);
    expect(r?.newAchievements).toContain('boss-slayer');
  });

  it('applies the streak multiplier across days and levels up', async () => {
    const ids: string[] = [];
    for (let d = 0; d < 3; d++) ids.push(await repo.createQuest(db, input({ rank: 'S' }), [], T0 + d * DAY));
    const results = [];
    for (let d = 0; d < 3; d++) results.push(await completeQuest(db, ids[d], T0 + d * DAY));
    expect(results.map((r) => r?.xpGained)).toEqual([120, 126, 132]); // streak 0,1,2 -> +0,5,10%
    expect(results[2]?.streak).toBe(3);
    expect(results[2]?.newAchievements).toContain('on-fire');
    const stats = await repo.getStats(db, toDayKey(new Date(T0 + 2 * DAY)));
    expect(stats.totalXp).toBe(378);
    expect(stats.level).toBe(3); // thresholds: L3 = 300
    expect(results.some((r) => r?.leveledUp)).toBe(true);
  });

  it('un-completing reverts xp but achievements stay unlocked', async () => {
    const id = await repo.createQuest(db, input(), [], T0);
    await completeQuest(db, id, T0);
    expect(await uncompleteQuest(db, id, T0 + 1)).toBe(true);
    expect(await uncompleteQuest(db, id, T0 + 2)).toBe(false);
    const stats = await repo.getStats(db, '2026-06-10');
    expect(stats.totalXp).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(Object.keys(await repo.listUnlocked(db))).toContain('first-blood');
    // can be completed again for fresh xp
    expect((await completeQuest(db, id, T0 + 3))?.xpGained).toBe(35);
  });

  it('does not count deleted quests', async () => {
    const id = await repo.createQuest(db, input(), [], T0);
    await completeQuest(db, id, T0);
    await repo.deleteQuest(db, id, T0 + 1);
    expect((await repo.getStats(db, '2026-06-10')).totalXp).toBe(0);
  });

  it('returns null for unknown quests', async () => {
    expect(await completeQuest(db, 'nope', T0)).toBeNull();
  });
});

describe('looks', () => {
  it('every colourway is free to equip from the start; unknown ids are refused', async () => {
    expect(await equip(db, 'crimson', T0)).toBe(true);
    expect(await repo.getSetting(db, 'equipped')).toBe('crimson');
    expect(await equip(db, 'ghost', T0 + 1)).toBe(false);
    expect(await repo.getSetting(db, 'equipped')).toBe('crimson');
    expect(await equip(db, 'violet', T0 + 3)).toBe(true);
    expect(await repo.getSetting(db, 'equipped')).toBe('violet');
  });
});

describe('notes', () => {
  it('supports CRUD with pinned ordering', async () => {
    const a = await repo.createNote(db, { title: 'A', body: 'one', color: '#22E4FF', pinned: false, folderId: null }, T0);
    const b = await repo.createNote(db, { title: 'B', body: 'two', color: '#FF7EB6', pinned: true, folderId: null }, T0 + 1);
    expect((await repo.listNotes(db)).map((n) => n.id)).toEqual([b, a]);
    await repo.updateNote(db, a, { title: 'A2', body: 'x', color: '#22E4FF', pinned: true, folderId: null }, T0 + 10);
    expect((await repo.listNotes(db)).map((n) => n.id)).toEqual([a, b]); // newest edit first among pinned
    await repo.deleteNote(db, a, T0 + 11);
    expect((await repo.listNotes(db)).map((n) => n.id)).toEqual([b]);
    expect((await repo.getStats(db, '2026-06-10')).noteCount).toBe(1);
  });
});

describe('backup & sync merge', () => {
  it('round-trips through export / parse / apply', async () => {
    const id = await repo.createQuest(db, input(), [{ title: 'sub', done: false }], T0);
    await completeQuest(db, id, T0);
    await repo.createNote(db, { title: 'n', body: 'b', color: '#22E4FF', pinned: false, folderId: null }, T0);
    const snap = await repo.exportSnapshot(db, T0 + 1);
    const { snapshot, dropped } = parseSnapshot(JSON.parse(JSON.stringify(snap)));
    expect(dropped).toBe(0);

    const db2 = createTestDb();
    await migrate(db2);
    await repo.applySnapshot(db2, snapshot);
    const s1 = await repo.getStats(db, '2026-06-10');
    const s2 = await repo.getStats(db2, '2026-06-10');
    expect(s2.totalXp).toBe(s1.totalXp);
    expect(s2.noteCount).toBe(1);
    expect((await repo.listQuests(db2))[0].subtasks).toHaveLength(1);
    db2.close();
  });

  it('merges last-write-wins, keeping deletes and both sides additions', async () => {
    const shared = await repo.createQuest(db, input({ title: 'shared' }), [], T0);
    const localOnly = await repo.createQuest(db, input({ title: 'local' }), [], T0 + 1);
    const base = await repo.exportSnapshot(db, T0 + 2);

    const remote = JSON.parse(JSON.stringify(base));
    remote.quests = remote.quests.filter((q: { id: string }) => q.id !== localOnly);
    remote.quests[0].title = 'shared (edited remotely)';
    remote.quests[0].updatedAt = T0 + 100;
    remote.quests.push({ ...base.quests[0], id: 'remote-new', title: 'remote', updatedAt: T0 + 50 });

    const merged = mergeSnapshots(base, parseSnapshot(remote).snapshot, T0 + 200);
    const byId = Object.fromEntries(merged.quests.map((q) => [q.id, q]));
    expect(byId[shared].title).toBe('shared (edited remotely)');
    expect(byId[localOnly].title).toBe('local');
    expect(byId['remote-new'].title).toBe('remote');
    // merging again is a no-op (idempotent)
    expect(mergeSnapshots(merged, merged, T0 + 300).quests).toHaveLength(merged.quests.length);

    await repo.applySnapshot(db, merged);
    expect((await repo.listQuests(db)).map((q) => q.title).sort()).toEqual(['local', 'remote', 'shared (edited remotely)']);
  });

  it('propagates deletions via tombstones', async () => {
    const id = await repo.createQuest(db, input(), [], T0);
    const before = await repo.exportSnapshot(db, T0 + 1);
    await repo.deleteQuest(db, id, T0 + 10);
    const after = await repo.exportSnapshot(db, T0 + 11);
    const merged = mergeSnapshots(after, before, T0 + 12);
    expect(merged.quests[0].deletedAt).not.toBeNull();
  });

  it('rejects foreign or newer backups and drops bad rows', () => {
    expect(() => parseSnapshot({})).toThrow(/Not a Quest Log backup/);
    expect(() => parseSnapshot(null)).toThrow();
    expect(() => parseSnapshot({ app: 'quest-log', version: 99 })).toThrow(/newer version/);
    const { snapshot, dropped } = parseSnapshot({
      app: 'quest-log', version: 1,
      quests: [{ id: 'ok', title: 't', createdAt: 1, updatedAt: 1, rank: 'ZZ', dueDate: '2026-99-99' }, { id: 5 }, 'junk'],
      notes: 'not-an-array',
    });
    expect(dropped).toBe(2);
    expect(snapshot.quests).toHaveLength(1);
    expect(snapshot.quests[0].rank).toBe('E');
    expect(snapshot.quests[0].dueDate).toBeNull();
    expect(snapshot.notes).toEqual([]);
    expect(emptySnapshot(1).quests).toEqual([]);
  });
});
