/* LEAD (owner 2026-12-07, decision Q9): a daily copy of every family world on top of the hourly ring (room-backup.ts, COMBAT),
 * and a restore that puts a room back to any copy in one call.
 *  - daily copy `simday:<code>`: at most once per DAILY_EVERY_MS of hub time, only from a room that loaded fine (a fresh
 *    stand-in world never overwrites it). Kept even when the room is deleted (support can still bring it back).
 *  - restore(code, from): only while nobody is in the room (no live client keeps an old diff baseline). The current stored
 *    world is first copied to `simprev:<code>:<time>` (nothing is ever lost), the chosen copy must load cleanly, otherwise
 *    the previous world is put back and the call reports `copy_unreadable`.
 * Copies: h0 / h1 / h2 = hourly ring (newest first), day = daily copy. */
import type { Store } from './hub.ts';
import type { RoomSim } from './room-sim.ts';
import { BACKUP_SLOTS, backupKey } from './room-backup.ts';

export const DAILY_EVERY_MS = 24 * 60 * 60 * 1000;
export const dailyKey = (code: string): string => `simday:${code}`;
const dailyTimeKey = (code: string): string => `simday:${code}:t`;
const hourTimeKey = (code: string): string => `simbak:${code}:t`;
export const prevKey = (code: string, now: number): string => `simprev:${code}:${now}`;

export type CopyId = 'h0' | 'h1' | 'h2' | 'day';
export const COPY_IDS: CopyId[] = ['h0', 'h1', 'h2', 'day'];
export const copyKey = (code: string, id: CopyId): string => (id === 'day' ? dailyKey(code) : backupKey(code, Number(id.slice(1))));

export class RoomDaily {
  private last = new Map<string, number>();
  constructor(
    private readonly store: Store,
    private readonly now: () => number,
  ) {}

  /** After an autosave: refresh the daily copy when it is a day old. True when it wrote one. */
  async maybeDaily(code: string, sim: RoomSim): Promise<boolean> {
    if (sim.loadFailed) return false;
    const now = this.now();
    let t = this.last.get(code);
    if (t === undefined) {
      const raw = await this.store.get(dailyTimeKey(code));
      t = raw !== undefined && Number.isFinite(Number(raw)) ? Number(raw) : -Infinity;
      this.last.set(code, t);
    }
    if (now - t < DAILY_EVERY_MS) return false;
    await this.store.put(dailyKey(code), sim.save());
    await this.store.put(dailyTimeKey(code), String(now));
    this.last.set(code, now);
    return true;
  }

  /** Which copies exist for a room (and when the newest hourly / the daily one were taken). */
  async list(code: string): Promise<{ id: CopyId; bytes: number; at: number | null }[]> {
    const out: { id: CopyId; bytes: number; at: number | null }[] = [];
    const ht = Number(await this.store.get(hourTimeKey(code))) || null;
    const dt = Number(await this.store.get(dailyTimeKey(code))) || null;
    for (const id of COPY_IDS) {
      if (id !== 'day' && Number(id.slice(1)) >= BACKUP_SLOTS) continue;
      const v = await this.store.get(copyKey(code, id));
      if (v === undefined) continue;
      out.push({ id, bytes: v.length, at: id === 'day' ? dt : id === 'h0' ? ht : null });
    }
    return out;
  }
}

export type RestoreResult = { ok: true; from: CopyId; keptAs: string | null } | { ok: false; err: 'no_room' | 'room_busy' | 'bad_copy' | 'no_copy' | 'copy_unreadable' };

/** Put a room back to one of its copies. `hub` gives just what restore needs from the hub. */
export async function restoreRoom(
  store: Store,
  now: () => number,
  code: string,
  from: string,
  hub: { exists: boolean; busy: boolean; closeLive: () => void; loadsCleanly: (save: string) => boolean },
): Promise<RestoreResult> {
  if (!hub.exists) return { ok: false, err: 'no_room' };
  if (!(COPY_IDS as string[]).includes(from)) return { ok: false, err: 'bad_copy' };
  if (hub.busy) return { ok: false, err: 'room_busy' };
  const id = from as CopyId;
  const copy = await store.get(copyKey(code, id));
  if (copy === undefined) return { ok: false, err: 'no_copy' };
  if (!hub.loadsCleanly(copy)) return { ok: false, err: 'copy_unreadable' };
  hub.closeLive(); // the live sim is saved by the caller before this call; it is dropped so the next join opens the copy
  const cur = await store.get('sim:' + code);
  let keptAs: string | null = null;
  if (cur !== undefined && cur !== copy) { keptAs = prevKey(code, now()); await store.put(keptAs, cur); }
  await store.put('sim:' + code, copy);
  return { ok: true, from: id, keptAs };
}
