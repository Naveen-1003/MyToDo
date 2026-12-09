import { create } from 'zustand';
import { openDatabaseAsync } from 'expo-sqlite';
import { migrate } from '@/db/schema';
import * as repo from '@/db/repo';
import { completeQuest, CompletionResult, equip, uncompleteQuest } from '@/db/service';
import type { Db, Folder, Note, Quest, QuestInput, SubtaskInput } from '@/db/types';
import { toDayKey, DayKey } from '@/logic/dates';
import { DEFAULT_ITEM_ID, getItem } from '@/logic/shop';
import { syncNow } from '@/sync/drive';
import { googleTokens, isGoogleConfigured, restoreGoogleSession, signInToGoogle, signOutOfGoogle } from '@/sync/google';
import { AUTO_SYNC_DELAY_MS } from '@/config';
import { setHapticsEnabled } from '@/lib/haptics';
import { clampMinutes, DEFAULT_PREFS, ReminderPrefs } from '@/logic/reminders';
import { backupFileBase, ImportSummary, LOCAL_SETTING_PREFIX, mergeSnapshots, parseSnapshot, summarize } from '@/logic/backup';

export const CHARACTERS = ['girl', 'blinky', 'kuzu', 'mascot', 'merv'] as const;
export type Character = (typeof CHARACTERS)[number];
export const isCharacter = (v: unknown): v is Character => (CHARACTERS as readonly unknown[]).includes(v);

/** A different companion on every launch: any character except the one shown last time. */
export function nextCharacter(last: unknown, rand: () => number = Math.random): Character {
  const pool = CHARACTERS.filter((c) => c !== last);
  return pool[Math.floor(rand() * pool.length)] ?? CHARACTERS[0];
}

export type Reward = CompletionResult & { id: number };

export type AutoBackup = { enabled: boolean; dirUri: string | null; lastAt: number | null };

export type SyncState = {
  status: 'off' | 'idle' | 'syncing' | 'error';
  email: string | null;
  lastAt: number | null;
  message: string | null;
};

type AppState = {
  ready: boolean;
  initError: string | null;
  today: DayKey;
  quests: Quest[];
  notes: Note[];
  folders: Folder[];
  stats: repo.FullStats | null;
  unlocked: Record<string, number>;
  equipped: string;
  character: Character;
  haptics: boolean;
  reminders: ReminderPrefs;
  autoBackup: AutoBackup;
  reward: Reward | null;
  sync: SyncState;

  init(): Promise<void>;
  refresh(): Promise<void>;
  addQuest(input: QuestInput, subtasks: SubtaskInput[]): Promise<string>;
  editQuest(id: string, input: QuestInput, subtasks: SubtaskInput[]): Promise<void>;
  removeQuest(id: string): Promise<void>;
  toggleQuest(id: string): Promise<void>;
  toggleSubtask(id: string, done: boolean): Promise<void>;
  saveNote(id: string | null, input: repo.NoteInput): Promise<string>;
  removeNote(id: string): Promise<void>;
  /** Creates (id null) or renames a folder. Returns its id. */
  saveFolder(id: string | null, name: string): Promise<string>;
  /** Deletes the folder; its notes move back to the top level. */
  removeFolder(id: string): Promise<void>;
  equipItem(id: string): Promise<void>;
  setHaptics(on: boolean): Promise<void>;
  setReminders(patch: Partial<ReminderPrefs>): Promise<void>;
  /** Builds a full backup of everything on this device as JSON text. */
  exportData(): Promise<{ base: string; json: string }>;
  /** Merges a backup file into this device (newer edits win) and refreshes the screens. */
  importData(raw: unknown): Promise<ImportSummary>;
  setAutoBackup(patch: Partial<AutoBackup>): Promise<void>;
  setCharacter(c: Character): Promise<void>;
  dismissReward(): void;
  connectGoogle(): Promise<void>;
  disconnectGoogle(): Promise<void>;
  syncNow(): Promise<void>;
  scheduleSync(): void;
};

let db: Db | null = null;
let rewardCounter = 0;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncing = false;

/** Serialises every write so rapid taps can never interleave read-modify-write sequences. */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.catch(() => undefined);
  return run;
}

const need = (): Db => {
  if (!db) throw new Error('Database is not ready yet.');
  return db;
};

export const useApp = create<AppState>()((set, get) => {
  const mutate = async <T,>(job: (d: Db, now: number) => Promise<T>): Promise<T> => {
    const result = await enqueue(() => job(need(), Date.now()));
    await get().refresh();
    get().scheduleSync();
    return result;
  };

  return {
    ready: false,
    initError: null,
    today: toDayKey(new Date()),
    quests: [],
    notes: [],
    folders: [],
    stats: null,
    unlocked: {},
    equipped: DEFAULT_ITEM_ID,
    character: 'girl',
    haptics: true,
    reminders: DEFAULT_PREFS,
    autoBackup: { enabled: false, dirUri: null, lastAt: null },
    reward: null,
    sync: { status: 'off', email: null, lastAt: null, message: null },

    async init() {
      if (get().ready) return;
      try {
        db = (await openDatabaseAsync('questlog.db')) as unknown as Db;
        await db.execAsync('PRAGMA journal_mode = WAL;');
        await migrate(db);
        const haptics = (await repo.getSetting(db, 'haptics')) !== 'off';
        setHapticsEnabled(haptics);
        const [remOn, remStreak, remDue] = await Promise.all([
          repo.getSetting(db, 'remind'), repo.getSetting(db, 'remindStreakAt'), repo.getSetting(db, 'remindDueAt'),
        ]);
        const minutes = (raw: string | null | undefined, fallback: number) => {
          const n = Number(raw);
          return raw != null && raw !== '' && Number.isFinite(n) ? clampMinutes(n) : fallback;
        };
        const [abOn, abDir, abLast] = await Promise.all([
          repo.getSetting(db, 'local.autoBackup'), repo.getSetting(db, 'local.autoBackupDir'), repo.getSetting(db, 'local.lastBackupAt'),
        ]);
        const lastAt = Number(abLast);
        set({
          haptics,
          autoBackup: {
            enabled: abOn === 'on' && !!abDir,
            dirUri: abDir || null,
            lastAt: abLast && Number.isFinite(lastAt) ? lastAt : null,
          },
          reminders: {
            enabled: remOn !== 'off',
            streakAt: minutes(remStreak, DEFAULT_PREFS.streakAt),
            dueAt: minutes(remDue, DEFAULT_PREFS.dueAt),
          },
        });
        // Rotate the companion each launch (and remember it, so the next launch rotates away from it).
        const lastCharacter = await repo.getSetting(db, 'character');
        if (isCharacter(lastCharacter)) await repo.setSetting(db, 'character', nextCharacter(lastCharacter), Date.now());
        await get().refresh();
        set({ ready: true });
        // Restore the Google session in the background; never blocks startup.
        void restoreGoogleSession().then((acct) => {
          if (acct) {
            set({ sync: { ...get().sync, status: 'idle', email: acct.email } });
            void get().syncNow();
          }
        });
      } catch (e) {
        set({ initError: e instanceof Error ? e.message : String(e) });
      }
    },

    async refresh() {
      const d = need();
      const today = toDayKey(new Date());
      const [quests, notes, folders, stats, unlocked, equippedRaw] = await Promise.all([
        repo.listQuests(d), repo.listNotes(d), repo.listFolders(d), repo.getStats(d, today), repo.listUnlocked(d),
        repo.getSetting(d, 'equipped'),
      ]);
      const equipped = getItem(equippedRaw).id; // unknown or missing falls back to the default colour
      const characterRaw = await repo.getSetting(d, 'character');
      const character: Character = isCharacter(characterRaw) ? characterRaw : 'girl';
      set({ today, quests, notes, folders, stats, unlocked, equipped, character });
    },

    addQuest: (input, subtasks) => mutate((d, now) => repo.createQuest(d, input, subtasks, now)),
    editQuest: (id, input, subtasks) => mutate((d, now) => repo.updateQuest(d, id, input, subtasks, now)),
    removeQuest: (id) => mutate((d, now) => repo.deleteQuest(d, id, now)),

    async toggleQuest(id) {
      const quest = get().quests.find((q) => q.id === id);
      if (!quest) return;
      if (quest.completedAt !== null) {
        await mutate((d, now) => uncompleteQuest(d, id, now));
        return;
      }
      const result = await mutate((d, now) => completeQuest(d, id, now));
      if (result) set({ reward: { ...result, id: ++rewardCounter } });
    },

    toggleSubtask: (id, done) => mutate((d, now) => repo.setSubtaskDone(d, id, done, now)),

    saveNote: (id, input) =>
      mutate(async (d, now) => {
        if (id) { await repo.updateNote(d, id, input, now); return id; }
        return repo.createNote(d, input, now);
      }),
    removeNote: (id) => mutate((d, now) => repo.deleteNote(d, id, now)),
    saveFolder: (id, name) =>
      mutate(async (d, now) => {
        if (id) { await repo.renameFolder(d, id, name, now); return id; }
        return repo.createFolder(d, name, now);
      }),
    removeFolder: (id) => mutate((d, now) => repo.deleteFolder(d, id, now)),

    async equipItem(id) {
      await mutate((d, now) => equip(d, id, now));
    },

    async setHaptics(on) {
      setHapticsEnabled(on);
      set({ haptics: on });
      await mutate((d, now) => repo.setSetting(d, 'haptics', on ? 'on' : 'off', now));
    },

    async setReminders(patch) {
      const next: ReminderPrefs = { ...get().reminders, ...patch };
      next.streakAt = clampMinutes(next.streakAt);
      next.dueAt = clampMinutes(next.dueAt);
      set({ reminders: next });
      await mutate(async (d, now) => {
        await repo.setSetting(d, 'remind', next.enabled ? 'on' : 'off', now);
        await repo.setSetting(d, 'remindStreakAt', String(next.streakAt), now);
        await repo.setSetting(d, 'remindDueAt', String(next.dueAt), now);
      });
    },

    async exportData() {
      const now = Date.now();
      const snapshot = await enqueue(() => repo.exportSnapshot(need(), now));
      return { base: backupFileBase(new Date(now)), json: JSON.stringify(snapshot) };
    },

    async importData(raw) {
      const { snapshot: incoming, dropped } = parseSnapshot(raw);
      // Settings that describe this device (like the backup folder) must never be overwritten by a file.
      incoming.settings = incoming.settings.filter((st) => !st.key.startsWith(LOCAL_SETTING_PREFIX));
      await mutate(async (d, now) => {
        const merged = mergeSnapshots(await repo.exportSnapshot(d, now), incoming, now);
        await repo.applySnapshot(d, merged);
      });
      return summarize(incoming, dropped);
    },

    async setAutoBackup(patch) {
      const next: AutoBackup = { ...get().autoBackup, ...patch };
      if (!next.dirUri) next.enabled = false;
      set({ autoBackup: next });
      await mutate(async (d, now) => {
        await repo.setSetting(d, 'local.autoBackup', next.enabled ? 'on' : 'off', now);
        await repo.setSetting(d, 'local.autoBackupDir', next.dirUri ?? '', now);
        await repo.setSetting(d, 'local.lastBackupAt', next.lastAt === null ? '' : String(next.lastAt), now);
      });
    },

    async setCharacter(c) {
      await mutate((d, now) => repo.setSetting(d, 'character', c, now));
    },

    dismissReward: () => set({ reward: null }),

    async connectGoogle() {
      if (!isGoogleConfigured()) {
        set({ sync: { ...get().sync, status: 'off', message: 'Google backup is not configured in this build.' } });
        return;
      }
      try {
        const acct = await signInToGoogle();
        if (!acct) return;
        set({ sync: { ...get().sync, status: 'idle', email: acct.email, message: null } });
        await get().syncNow();
      } catch (e) {
        set({ sync: { ...get().sync, status: 'error', message: e instanceof Error ? e.message : 'Sign-in failed.' } });
      }
    },

    async disconnectGoogle() {
      try { await signOutOfGoogle(); } catch { /* already signed out */ }
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
      set({ sync: { status: 'off', email: null, lastAt: get().sync.lastAt, message: null } });
    },

    async syncNow() {
      if (syncing || !get().sync.email) return;
      syncing = true;
      set({ sync: { ...get().sync, status: 'syncing', message: null } });
      try {
        // Holding the write queue means no local edit can slip in mid-merge.
        const report = await enqueue(() => syncNow(need(), googleTokens, Date.now()));
        await get().refresh();
        set({ sync: { ...get().sync, status: 'idle', lastAt: report.at, message: null } });
      } catch (e) {
        set({ sync: { ...get().sync, status: 'error', message: e instanceof Error ? e.message : 'Sync failed.' } });
      } finally {
        syncing = false;
      }
    },

    scheduleSync() {
      if (!get().sync.email) return;
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => { syncTimer = null; void get().syncNow(); }, AUTO_SYNC_DELAY_MS);
    },
  };
});

/** Quests due today or overdue (not yet completed), plus anything completed today. */
export function selectToday(quests: Quest[], today: DayKey) {
  const active = quests.filter((q) => q.completedAt === null && q.dueDate !== null && q.dueDate <= today);
  const anytime = quests.filter((q) => q.completedAt === null && q.dueDate === null);
  const done = quests.filter((q) => q.completedDay === today);
  return { active, anytime, done };
}
