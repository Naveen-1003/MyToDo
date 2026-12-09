/** @jest-environment node */
import { createTestDb } from '../test-utils/nodeDb';
import { migrate, MIGRATIONS } from '@/db/schema';
import * as repo from '@/db/repo';
import { mergeSnapshots, parseSnapshot } from '@/logic/backup';
import { cleanFolderName, effectiveFolderId, folderNameTaken, noteCounts, notesAt } from '@/logic/folders';
import type { Folder, Note } from '@/db/types';

const T0 = new Date(2026, 5, 10, 12, 0, 0).getTime();
const note = (title: string, folderId: string | null = null) => ({ title, body: '', color: '#22E4FF', pinned: false, folderId });

let db: ReturnType<typeof createTestDb>;
beforeEach(async () => { db = createTestDb(); await migrate(db); });
afterEach(() => db.close());

describe('folders in the database', () => {
  it('creates, renames and lists folders alphabetically', async () => {
    const b = await repo.createFolder(db, '  Work ', T0);
    const a = await repo.createFolder(db, 'ideas', T0 + 1);
    expect((await repo.listFolders(db)).map((f) => f.name)).toEqual(['ideas', 'Work']);
    await repo.renameFolder(db, b, 'Admin', T0 + 2);
    expect((await repo.listFolders(db)).map((f) => f.name)).toEqual(['Admin', 'ideas']);
    expect(a).not.toBe(b);
  });

  it('stores a note\'s folder and lets it move or leave', async () => {
    const f = await repo.createFolder(db, 'Work', T0);
    const n = await repo.createNote(db, note('a', f), T0);
    expect((await repo.getNote(db, n))?.folderId).toBe(f);
    await repo.updateNote(db, n, note('a', null), T0 + 5);
    expect((await repo.getNote(db, n))?.folderId).toBeNull();
  });

  it('deleting a folder keeps its notes and moves them to the top level', async () => {
    const f = await repo.createFolder(db, 'Work', T0);
    const n1 = await repo.createNote(db, note('a', f), T0);
    const n2 = await repo.createNote(db, note('b', f), T0);
    const other = await repo.createNote(db, note('c'), T0);
    await repo.deleteFolder(db, f, T0 + 9);
    expect(await repo.listFolders(db)).toEqual([]);
    const notes = await repo.listNotes(db);
    expect(notes.map((n) => n.id).sort()).toEqual([n1, n2, other].sort());
    expect(notes.every((n) => n.folderId === null)).toBe(true);
  });

  it('upgrades an existing database without losing notes', async () => {
    const old = createTestDb();
    await old.execAsync(MIGRATIONS[0]);
    await old.execAsync('PRAGMA user_version = 1');
    await old.runAsync(`INSERT INTO notes (id, title, body, color, pinned, created_at, updated_at, deleted_at) VALUES ('n1','Old','body','#22E4FF',1,1,1,NULL)`);
    await migrate(old);
    const notes = await repo.listNotes(old);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ id: 'n1', title: 'Old', pinned: true, folderId: null });
    expect(await repo.listFolders(old)).toEqual([]);
    old.close();
  });
});

describe('folders in backups', () => {
  it('round-trips folders and note placement', async () => {
    const f = await repo.createFolder(db, 'Work', T0);
    const n = await repo.createNote(db, note('a', f), T0);
    const snap = parseSnapshot(JSON.parse(JSON.stringify(await repo.exportSnapshot(db, T0 + 1)))).snapshot;
    const db2 = createTestDb();
    await migrate(db2);
    await repo.applySnapshot(db2, snap);
    expect((await repo.listFolders(db2)).map((x) => x.name)).toEqual(['Work']);
    expect((await repo.getNote(db2, n))?.folderId).toBe(f);
    db2.close();
  });

  it('reads backups made before folders existed', () => {
    const { snapshot, dropped } = parseSnapshot({
      app: 'quest-log', version: 1,
      notes: [{ id: 'n', title: 't', body: '', color: '#22E4FF', pinned: false, createdAt: 1, updatedAt: 1, deletedAt: null }],
    });
    expect(dropped).toBe(0);
    expect(snapshot.folders).toEqual([]);
    expect(snapshot.notes[0].folderId).toBeNull();
  });

  it('merges folders by newest edit', async () => {
    const f = await repo.createFolder(db, 'Work', T0);
    const before = await repo.exportSnapshot(db, T0 + 1);
    await repo.renameFolder(db, f, 'Office', T0 + 5);
    const after = await repo.exportSnapshot(db, T0 + 6);
    expect(mergeSnapshots(after, before, T0 + 7).folders[0].name).toBe('Office');
    expect(mergeSnapshots(before, after, T0 + 7).folders[0].name).toBe('Office');
  });
});

describe('folder helpers', () => {
  const folders: Folder[] = [{ id: 'f1', name: 'Work', createdAt: 1, updatedAt: 1 }];
  const mk = (id: string, folderId: string | null): Note => ({ id, title: id, body: '', color: '#22E4FF', pinned: false, folderId, createdAt: 1, updatedAt: 1 });
  const notes = [mk('a', 'f1'), mk('b', null), mk('c', 'gone')];

  it('treats notes in a missing folder as top level', () => {
    expect(effectiveFolderId(notes[2], folders)).toBeNull();
    expect(notesAt(notes, folders, null).map((n) => n.id)).toEqual(['b', 'c']);
    expect(notesAt(notes, folders, 'f1').map((n) => n.id)).toEqual(['a']);
    expect(noteCounts(notes, folders)).toEqual({ f1: 1 });
  });

  it('cleans and de-duplicates names', () => {
    expect(cleanFolderName('  a   b  ')).toBe('a b');
    expect(cleanFolderName('x'.repeat(100))).toHaveLength(40);
    expect(folderNameTaken(folders, ' work ')).toBe(true);
    expect(folderNameTaken(folders, 'work', 'f1')).toBe(false);
    expect(folderNameTaken(folders, 'Home')).toBe(false);
  });
});
