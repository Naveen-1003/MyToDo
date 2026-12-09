import type { DayKey } from '@/logic/dates';
import type { Category } from '@/logic/categories';
import type { Rank } from '@/logic/xp';

export type SqlParam = string | number | null;

/** The slice of expo-sqlite's SQLiteDatabase the app depends on (also implemented in tests). */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: SqlParam[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type Subtask = {
  id: string;
  questId: string;
  title: string;
  done: boolean;
  position: number;
};

export type Quest = {
  id: string;
  title: string;
  details: string;
  rank: Rank;
  category: Category;
  dueDate: DayKey | null;
  completedAt: number | null;
  completedDay: DayKey | null;
  xpAwarded: number;
  createdAt: number;
  updatedAt: number;
  subtasks: Subtask[];
};

export type Note = {
  id: string;
  title: string;
  body: string;
  color: string;
  pinned: boolean;
  /** The folder this note lives in, or null when it sits at the top level. */
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
};

export type Folder = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export type QuestInput = {
  title: string;
  details: string;
  rank: Rank;
  category: Category;
  dueDate: DayKey | null;
};

export type SubtaskInput = { id?: string; title: string; done: boolean };
