import type { Folder, Note } from '@/db/types';

export const MAX_FOLDER_NAME = 40;

/** Trims and caps a folder name. Returns '' when nothing usable is left. */
export const cleanFolderName = (raw: string) => raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FOLDER_NAME);

/** True if another folder already uses this name (case-insensitive). `exceptId` is the folder being renamed. */
export function folderNameTaken(folders: readonly Folder[], name: string, exceptId: string | null = null): boolean {
  const n = cleanFolderName(name).toLowerCase();
  return folders.some((f) => f.id !== exceptId && f.name.toLowerCase() === n);
}

/**
 * The folder a note effectively lives in. A note pointing at a folder that no longer exists (for example one
 * deleted on another device before a backup was merged) is treated as top level instead of vanishing.
 */
export function effectiveFolderId(note: Note, folders: readonly Folder[]): string | null {
  return note.folderId !== null && folders.some((f) => f.id === note.folderId) ? note.folderId : null;
}

/** Notes shown at one level: a folder's notes, or the top-level ones when `folderId` is null. */
export function notesAt(notes: readonly Note[], folders: readonly Folder[], folderId: string | null): Note[] {
  return notes.filter((n) => effectiveFolderId(n, folders) === folderId);
}

export function noteCounts(notes: readonly Note[], folders: readonly Folder[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of notes) {
    const id = effectiveFolderId(n, folders);
    if (id) out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}
