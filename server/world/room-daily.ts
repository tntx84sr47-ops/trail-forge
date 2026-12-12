/* LEAD (owner 2026-12-07, decision Q9): a daily copy of every family world on top of the hourly ring (room-backup.ts, COMBAT),
 * and a restore that puts a room back to any copy in one call.
 *  - daily copy `simday:<code>`: at most once per DAILY_EVERY_MS of hub time, only from a room that loaded fine (a fresh
 *    stand-in world never overwrites it). Kept even when the room is deleted (support can still bring it back).
 *  - restore(code, from): only while nobody is in the room (no live client keeps an old diff baseline). The current stored
 *    world is first copied to `simprev:<code>:<time>` (nothing is ever lost), the chosen copy must load cleanly, otherwise
 *    the previous world is put back and the call reports `copy_unreadable`.
 * Copies: h0 / h1 / h2 = hourly ring (newest first), day = daily copy, pre0 / pre1 = the stored world exactly as it was
 * BEFORE a load changed it (a save migration / normalisation; keepPreMigration): load -> save round-trips byte-identically, so
 * any difference at open time means the engine rewrote the world, and the original bytes are kept (ring of 2, newest first). */
import type { Store } from './hub.ts';
import type { RoomSim } from './room-sim.ts';
import { BACKUP_SLOTS, backupKey } from './room-backup.ts';
import { shiftPreInfo } from './room-premigrate.ts'; // ==== LIVEOPS ==== W2-05 stage 2

export const DAILY_EVERY_MS = 24 * 60 * 60 * 1000;
export const dailyKey = (code: string): string => `simday:${code}`;
const dailyTimeKey = (code: string): string => `simday:${code}:t`;
const hourTimeKey = (code: string): string => `simbak:${code}:t`;
export const prevKey = (code: string, now: number): string => `simprev:${code}:${now}`;

export const PRE_SLOTS = 2;
export const preKey = (code: string, i: number): string => `simpre:${code}:${i}`;
const preTimeKey = (code: string): string => `simpre:${code}:t`;
export type CopyId = 'h0' | 'h1' | 'h2' | 'day' | 'pre0' | 'pre1';
export const COPY_IDS: CopyId[] = ['h0', 'h1', 'h2', 'day', 'pre0', 'pre1'];
export const copyKey = (code: string, id: CopyId): string =>
  id === 'day' ? dailyKey(code) : id.startsWith('pre') ? preKey(code, Number(id.slice(3))) : backupKey(code, Number(id.slice(1)));

/**
 * Right after a room is opened from its stored world: when the loaded world no longer saves back to the same bytes (the
 * engine migrated or normalised it), keep the stored bytes as `simpre:<code>:0` (the older one moves to :1). Opening the same
 * unchanged world again never adds a copy. Only for a world that loaded fine and was not itself restored from a backup.
 * True when a copy was written. Never throws into the hub: a store failure just means no extra copy.
 */
export async function keepPreMigration(store: Store, now: () => number, code: string, saved: string | undefined, sim: RoomSim): Promise<boolean> {
  try {
    if (saved === undefined || sim.loadFailed || sim.restoredFrom !== null) return false;
    if (sim.save() === saved) return false;
    const newest = await store.get(preKey(code, 0));
    if (newest === saved) return false;
    for (let i = PRE_SLOTS - 1; i > 0; i--) {
      const older = await store.get(preKey(code, i - 1));
      if (older !== undefined) await store.put(preKey(code, i), older);
    }
    await store.put(preKey(code, 0), saved);
    await store.put(preTimeKey(code), String(now()));
    await shiftPreInfo(store, code, now()); // ==== LIVEOPS ==== W2-05 stage 2: the menu records move with the copies
    return true;
  } catch {
    return false;
  }
}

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
    const pt = Number(await this.store.get(preTimeKey(code))) || null;
    for (const id of COPY_IDS) {
      if (id.startsWith('h') && Number(id.slice(1)) >= BACKUP_SLOTS) continue;
      const v = await this.store.get(copyKey(code, id));
      if (v === undefined) continue;
      out.push({ id, bytes: v.length, at: id === 'day' ? dt : id === 'h0' ? ht : id === 'pre0' ? pt : null });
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
