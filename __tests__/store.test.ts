/** @jest-environment node */
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async () => require('../test-utils/nodeDb').createTestDb(),
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: async () => undefined, impactAsync: async () => undefined, notificationAsync: async () => undefined,
  ImpactFeedbackStyle: { Medium: 'medium' }, NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), signInSilently: async () => ({ type: 'noSavedCredential' }) },
}));

import { CHARACTERS, nextCharacter, useApp } from '@/store/useApp';

const q = (title: string, rank: 'E' | 'S' = 'E') => ({ title, details: '', rank, category: 'life' as const, dueDate: null });

describe('companion rotation', () => {
  it('never repeats the last character and can reach every other one', () => {
    for (const last of CHARACTERS) {
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const next = nextCharacter(last);
        expect(next).not.toBe(last);
        seen.add(next);
      }
      expect(seen.size).toBe(CHARACTERS.length - 1);
    }
  });
  it('falls back to a valid character for unknown input', () => {
    expect(CHARACTERS).toContain(nextCharacter('nonsense'));
  });
});

describe('reminder settings', () => {
  beforeAll(async () => { await useApp.getState().init(); });
  it('defaults on at 8 PM / 9 AM, then saves and snaps changes', async () => {
    expect(useApp.getState().reminders).toEqual({ enabled: true, streakAt: 1200, dueAt: 540 });
    await useApp.getState().setReminders({ enabled: false, streakAt: 21 * 60 + 10 });
    expect(useApp.getState().reminders).toEqual({ enabled: false, streakAt: 21 * 60, dueAt: 540 });
  });
});

describe('app store', () => {
  beforeAll(async () => { await useApp.getState().init(); });

  it('boots with an empty profile', () => {
    const s = useApp.getState();
    expect(s.ready).toBe(true);
    expect(s.initError).toBeNull();
    expect(s.stats?.level).toBe(1);
    expect(s.character).toBe('girl');
    expect(s.equipped).toBe('violet');
  });

  it('completes a quest, sets a reward, and undoes it', async () => {
    const id = await useApp.getState().addQuest(q('first'), []);
    expect(useApp.getState().quests).toHaveLength(1);
    await useApp.getState().toggleQuest(id);
    let s = useApp.getState();
    expect(s.reward?.xpGained).toBe(10);
    expect(s.stats?.totalXp).toBe(10);
    expect(s.quests[0].completedAt).not.toBeNull();
    s.dismissReward();
    await useApp.getState().toggleQuest(id); // undo
    s = useApp.getState();
    expect(s.stats?.totalXp).toBe(0);
    expect(s.reward).toBeNull();
  });

  it('rapid double-taps never award twice', async () => {
    const id = await useApp.getState().addQuest(q('double tap'), []);
    await Promise.all([useApp.getState().toggleQuest(id), useApp.getState().toggleQuest(id), useApp.getState().toggleQuest(id)]);
    expect(useApp.getState().stats?.totalXp).toBe(10);
    expect(useApp.getState().stats?.completedCount).toBe(1);
  });

  it('flags a level-up when the threshold is crossed', async () => {
    let leveled = false;
    for (let i = 0; i < 3; i++) {
      const id = await useApp.getState().addQuest(q(`s${i}`, 'S'), []);
      await useApp.getState().toggleQuest(id);
      if (useApp.getState().reward?.leveledUp) leveled = true;
    }
    expect(leveled).toBe(true);
    expect(useApp.getState().stats!.level).toBeGreaterThanOrEqual(2);
  });

  it('persists character choice, and colours are free to use', async () => {
    await useApp.getState().setCharacter('kuzu');
    expect(useApp.getState().character).toBe('kuzu');
    await useApp.getState().equipItem('crimson');
    expect(useApp.getState().equipped).toBe('crimson');
    await useApp.getState().equipItem('violet');
    expect(useApp.getState().equipped).toBe('violet');
  });

  it('edits, adds notes and deletes quests', async () => {
    const id = await useApp.getState().addQuest(q('temp'), [{ title: 'step', done: false }]);
    await useApp.getState().editQuest(id, q('renamed', 'S'), [{ title: 'step', done: false }, { title: 'step 2', done: false }]);
    const quest = useApp.getState().quests.find((x) => x.id === id)!;
    expect(quest.title).toBe('renamed');
    expect(quest.subtasks).toHaveLength(2);
    await useApp.getState().toggleSubtask(quest.subtasks[0].id, true);
    expect(useApp.getState().quests.find((x) => x.id === id)!.subtasks[0].done).toBe(true);
    await useApp.getState().removeQuest(id);
    expect(useApp.getState().quests.find((x) => x.id === id)).toBeUndefined();

    const nid = await useApp.getState().saveNote(null, { title: 'n', body: 'b', color: '#22E4FF', pinned: false, folderId: null });
    expect(useApp.getState().notes).toHaveLength(1);
    await useApp.getState().saveNote(nid, { title: 'n2', body: 'b', color: '#22E4FF', pinned: true, folderId: null });
    expect(useApp.getState().notes[0].title).toBe('n2');
    await useApp.getState().removeNote(nid);
    expect(useApp.getState().notes).toHaveLength(0);
  });

  it('keeps cloud sync off when signed out', async () => {
    await useApp.getState().syncNow();
    expect(useApp.getState().sync.status).toBe('off');
    await useApp.getState().connectGoogle(); // not configured in tests
    expect(useApp.getState().sync.message).toMatch(/not configured/i);
  });
});

describe('export and import', () => {
  beforeAll(async () => { await useApp.getState().init(); });

  it('round-trips quests and notes, keeps device-only settings out, and merges instead of wiping', async () => {
    const id = await useApp.getState().addQuest(q('export me'), []);
    await useApp.getState().saveNote(null, { title: 'N', body: 'b', color: 'violet', pinned: false, folderId: null });
    await useApp.getState().setAutoBackup({ dirUri: 'content://secret/folder', enabled: true, lastAt: 123 });

    const { base, json } = await useApp.getState().exportData();
    expect(base).toMatch(/^quest-log-backup-\d{4}-\d{2}-\d{2}-\d{4}$/);
    expect(json).toContain('export me');
    expect(json).not.toContain('content://secret/folder'); // the backup folder never travels in a file

    // Remove the quest locally, then restore: it comes back, and the folder setting is untouched.
    await useApp.getState().removeQuest(id);
    expect(useApp.getState().quests.find((x) => x.id === id)).toBeUndefined();
    const stale = JSON.parse(json) as { quests: { id: string; updatedAt: number }[] };
    // The local deletion is newer than the file, so a merge keeps it deleted (newest edit wins).
    const r1 = await useApp.getState().importData(stale);
    expect(r1.quests).toBeGreaterThanOrEqual(1);
    expect(useApp.getState().quests.find((x) => x.id === id)).toBeUndefined();
    // A file whose copy is newer than the deletion restores it.
    stale.quests.forEach((x) => { x.updatedAt += 10_000_000; });
    await useApp.getState().importData(stale);
    expect(useApp.getState().quests.find((x) => x.id === id)?.title).toBe('export me');
    expect(useApp.getState().autoBackup).toEqual({ enabled: true, dirUri: 'content://secret/folder', lastAt: 123 });
  });

  it('rejects files that are not Quest Log backups', async () => {
    await expect(useApp.getState().importData({ hello: 'world' })).rejects.toThrow('Not a Quest Log backup');
    await expect(useApp.getState().importData('nope')).rejects.toThrow();
  });
});
