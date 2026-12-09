import { applySnapshot, exportSnapshot } from '@/db/repo';
import type { Db } from '@/db/types';
import { mergeSnapshots, parseSnapshot, Snapshot } from '@/logic/backup';

export const BACKUP_FILE_NAME = 'quest-log-backup.json';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

export class DriveError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'DriveError';
  }
}

type FetchFn = typeof fetch;

async function ensureOk(res: Response, what: string): Promise<Response> {
  if (res.ok) return res;
  let detail = '';
  try { detail = (await res.text()).slice(0, 200); } catch { /* ignore */ }
  throw new DriveError(`${what} failed (${res.status}) ${detail}`.trim(), res.status);
}

export async function findBackup(token: string, fetchFn: FetchFn = fetch): Promise<{ id: string } | null> {
  const q = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
  const res = await ensureOk(
    await fetchFn(`${API}/files?spaces=appDataFolder&q=${q}&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id)`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    'Looking for backup',
  );
  const body = (await res.json()) as { files?: { id: string }[] };
  return body.files && body.files.length > 0 ? { id: body.files[0].id } : null;
}

export async function downloadBackup(token: string, id: string, fetchFn: FetchFn = fetch): Promise<unknown> {
  const res = await ensureOk(
    await fetchFn(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } }),
    'Downloading backup',
  );
  return res.json();
}

export async function uploadBackup(
  token: string, snapshot: Snapshot, existingId: string | null, fetchFn: FetchFn = fetch,
): Promise<string> {
  const json = JSON.stringify(snapshot);
  if (existingId) {
    const res = await ensureOk(
      await fetchFn(`${UPLOAD}/files/${encodeURIComponent(existingId)}?uploadType=media&fields=id`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: json,
      }),
      'Updating backup',
    );
    return ((await res.json()) as { id: string }).id;
  }
  const boundary = `questlog${Math.random().toString(36).slice(2)}`;
  const meta = JSON.stringify({ name: BACKUP_FILE_NAME, parents: ['appDataFolder'], mimeType: 'application/json' });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--`;
  const res = await ensureOk(
    await fetchFn(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    }),
    'Creating backup',
  );
  return ((await res.json()) as { id: string }).id;
}

export type TokenProvider = {
  getAccessToken(): Promise<string>;
  /** Called after a 401 so the provider can drop a stale token before the single retry. */
  invalidate(token: string): Promise<void>;
};

export type SyncReport = { downloaded: boolean; uploaded: boolean; dropped: number; at: number };

/**
 * Two-way sync: pull the remote backup (if any), merge per record (last write wins),
 * write the merged result locally and push it back. Safe to run repeatedly.
 */
export async function syncNow(
  db: Db, auth: TokenProvider, now: number, fetchFn: FetchFn = fetch,
): Promise<SyncReport> {
  const run = async (token: string): Promise<SyncReport> => {
    const found = await findBackup(token, fetchFn);
    let dropped = 0;
    let downloaded = false;
    let local = await exportSnapshot(db, now);
    if (found) {
      const parsed = parseSnapshot(await downloadBackup(token, found.id, fetchFn));
      dropped = parsed.dropped;
      downloaded = true;
      local = mergeSnapshots(local, parsed.snapshot, now);
      await applySnapshot(db, local);
    }
    await uploadBackup(token, local, found?.id ?? null, fetchFn);
    return { downloaded, uploaded: true, dropped, at: now };
  };

  const token = await auth.getAccessToken();
  try {
    return await run(token);
  } catch (e) {
    if (e instanceof DriveError && e.status === 401) {
      await auth.invalidate(token);
      return run(await auth.getAccessToken());
    }
    throw e;
  }
}
