/* COMBAT — room backups and automatic restore (follow-up to the snapshot guard, #108 / #115).
 * The hub autosaves every room as `sim:<code>` every 10 s. A damaged snapshot is kept verbatim (never overwritten) but the
 * room then ran a fresh world. Now:
 *  - at most once per BACKUP_EVERY_MS of hub time, a room that loaded fine copies its snapshot into a ring of
 *    BACKUP_SLOTS backups `simbak:<code>:0..2` (0 = newest). A room whose stored world was refused never backs up, so
 *    a fresh stand-in world can never push the good copies out;
 *  - when the stored world is refused, the room tries the backups newest-first and opens the first one that loads. The
 *    damaged bytes are first copied to `simbad:<code>:<time>` (nothing is ever lost), and everyone who joins hears
 *    "restored from a backup copy" (RoomSim.restoredFrom → toast.room_restored).
 * The store is the hub's (Cloudflare: chunked Durable Object storage, so big v2 snapshots are fine). */
import type { Store } from './hub.ts';
import type { RoomSim } from './room-sim.ts';

export const BACKUP_SLOTS = 3;
export const BACKUP_EVERY_MS = 60 * 60 * 1000;

export const backupKey = (code: string, i: number): string => `simbak:${code}:${i}`;
const timeKey = (code: string): string => `simbak:${code}:t`;
export const damagedKey = (code: string, now: number): string => `simbad:${code}:${now}`;

export class RoomBackups {
  /** Last backup time per room (hub clock); read from the store once per room. */
  private last = new Map<string, number>();
  constructor(
    private readonly store: Store,
    private readonly now: () => number,
  ) {}

  /** After an autosave: copy the room into the backup ring when the last copy is old enough. True when it did. */
  async maybeBackup(code: string, sim: RoomSim): Promise<boolean> {
    if (sim.loadFailed) return false;
    const now = this.now();
    let t = this.last.get(code);
    if (t === undefined) {
      const raw = await this.store.get(timeKey(code));
      t = raw !== undefined && Number.isFinite(Number(raw)) ? Number(raw) : -Infinity;
      this.last.set(code, t);
    }
    if (now - t < BACKUP_EVERY_MS) return false;
    for (let i = BACKUP_SLOTS - 1; i > 0; i--) {
      const older = await this.store.get(backupKey(code, i - 1));
      if (older !== undefined) await this.store.put(backupKey(code, i), older);
    }
    await this.store.put(backupKey(code, 0), sim.save());
    await this.store.put(timeKey(code), String(now));
    this.last.set(code, now);
    return true;
  }

  /**
   * Build the room from its stored snapshot; if that is refused, from the newest backup that loads (the damaged bytes are
   * kept under `simbad:`). `make` builds a RoomSim from a snapshot with the room's settings.
   */
  async open(code: string, saved: string | undefined, make: (save: string | undefined) => RoomSim): Promise<RoomSim> {
    const sim = make(saved);
    if (!sim.loadFailed || saved === undefined) return sim;
    for (let i = 0; i < BACKUP_SLOTS; i++) {
      const copy = await this.store.get(backupKey(code, i));
      if (copy === undefined || copy === saved) continue;
      const restored = make(copy);
      if (restored.loadFailed) {
        restored.dispose(); // C-A4: a discarded attempt frees its physics worlds
        continue;
      }
      await this.store.put(damagedKey(code, this.now()), saved);
      restored.restoredFrom = i;
      sim.dispose(); // C-A4: the damaged room's sim is replaced
      return restored;
    }
    return sim;
  }

  /** A deleted room takes its backups with it (damaged copies stay for support). */
  async drop(code: string): Promise<void> {
    this.last.delete(code);
    for (let i = 0; i < BACKUP_SLOTS; i++) await this.store.del?.(backupKey(code, i));
    await this.store.del?.(timeKey(code));
  }
}

/* LIVEOPS VQ2-b (COMBAT): the hub's roster `meta` (players, tokens, rooms) gets the same care as the worlds. Before,
 * a `meta` that did not parse made the hub start empty and the next autosave wrote the empty roster over it: every family
 * lost its room codes and tokens (worlds orphaned under `sim:`). Now every meta write also lands as `meta:bak`; a `meta`
 * that does not parse is kept under `metabad:<time>` and the hub opens the copy instead. */
export const META_KEY = 'meta';
export const META_BAK = 'meta:bak';
export const metaDamagedKey = (now: number): string => `metabad:${now}`;
export interface MetaShape<P, R> {
  players: Record<string, P>;
  rooms: Record<string, R>;
}
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function parseMeta<P, R>(raw: string | undefined): MetaShape<P, R> | null {
  if (raw === undefined) return null;
  try {
    const j = JSON.parse(raw) as unknown;
    if (!isRecord(j) || (j.players !== undefined && !isRecord(j.players)) || (j.rooms !== undefined && !isRecord(j.rooms))) return null;
    return { players: (j.players ?? {}) as Record<string, P>, rooms: (j.rooms ?? {}) as Record<string, R> };
  } catch {
    return null;
  }
}
/** The roster to start from: `meta`, else (damaged, kept under metabad:) its last copy; null = a brand-new hub. */
export async function loadMeta<P, R>(store: Store, now: () => number): Promise<MetaShape<P, R> | null> {
  const raw = await store.get(META_KEY);
  if (raw === undefined) return null;
  const ok = parseMeta<P, R>(raw);
  if (ok) return ok;
  const bad = metaDamagedKey(now());
  await store.put(bad, raw);
  const copy = parseMeta<P, R>(await store.get(META_BAK));
  console.warn('[tf2] hub roster damaged, kept as', bad, copy ? '— opened its last copy' : '— no copy, starting empty');
  return copy;
}
/** Write the roster and its copy (a write cut short leaves the other one whole). */
export async function saveMeta(store: Store, json: string): Promise<void> {
  await store.put(META_KEY, json);
  await store.put(META_BAK, json);
}
