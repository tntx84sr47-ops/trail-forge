/* LEAD SAVE-SAFE-1 (board S-f8d1b6b): a copy of every family world BEFORE a new build first opens it.
 * Rule: "family worlds are never broken by updates". The hourly ring (room-backup.ts) and the damaged-snapshot guard
 * already save a world that failed to load. They cannot help when the new build loads the world "fine" but migrates
 * it wrongly (items re-graded, buildings moved, a field dropped): an hour later the ring has already copied the changed
 * world. Here the stored `sim:<code>` bytes are copied, untouched, the first time a different build opens the room:
 *  - `simver:<code>`          the build id that last opened the room;
 *  - `simpre:<code>:0|1`      the world exactly as the previous build left it (0 = newest; two kept, apart from the ring);
 *  - `simpre:<code>:info`     JSON [{slot, from, to, at}] so the restore screen can say "before update abc123 (Tue 18:04)".
 * Restore (stage 2 puts a one-tap button on it): the current world is first kept under `simbad:`, then the chosen copy
 * is written back to `sim:`. Nothing is ever deleted except by dropping the room. */
import type { Store } from './hub.ts';
import { SAVE_VERSION } from '../../shared/save.ts';

export const PRE_SLOTS = 2;
export const preKey = (code: string, i: number): string => `simpre:${code}:${i}`;
export const preInfoKey = (code: string): string => `simpre:${code}:info`;
export const verKey = (code: string): string => `simver:${code}`;
export const pendingInfoKey = (code: string): string => `simpre:${code}:info:pending`; // ==== LIVEOPS ==== W2-05 stage 2

/** ==== LIVEOPS ==== W2-05 stage 2: the other writer of the same slots (room-daily keepPreMigration: a load rewrote the world)
 *  shifts the menu records with the copies, so «World before update» never names the wrong copy. */
export async function shiftPreInfo(store: Store, code: string, at: number): Promise<void> {
  let infos: PreInfo[] = [];
  try {
    const raw = await store.get(preInfoKey(code));
    const v = raw ? (JSON.parse(raw) as PreInfo[]) : [];
    infos = Array.isArray(v) ? v.filter((x) => x && Number.isInteger(x.slot) && x.slot >= 0 && x.slot + 1 < PRE_SLOTS).map((x) => ({ ...x, slot: x.slot + 1 })) : [];
  } catch {
    infos = [];
  }
  const build = (await store.get(verKey(code))) ?? 'unknown';
  infos.unshift({ slot: 0, from: build, to: build, at });
  await store.put(preInfoKey(code), JSON.stringify(infos));
}

export interface PreInfo {
  slot: number;
  /** build that left the world (`unknown` = a room last opened before this guard existed) */
  from: string;
  /** build that was about to open it */
  to: string;
  /** hub clock, ms */
  at: number;
}

/** The running server's build id: TF_BUILD_SHA when the deploy sets it, else the save format (a format bump still counts). */
export function serverBuildId(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const sha = env?.TF_BUILD_SHA?.trim();
  return sha ? sha.slice(0, 12) : `sv${SAVE_VERSION}`;
}

export class PreMigrate {
  constructor(
    private readonly store: Store,
    private readonly now: () => number,
    readonly build: string = serverBuildId(), // ==== LIVEOPS ==== BUILD-ID: readable for /health (saveBuild)
  ) {}

  /** Call before a room is built from `saved`. Copies it when this build is not the one that last opened the room. True when it did.
   *  ==== LIVEOPS ==== W2-05 stage 2 (Agent05 #1036 PREMIGRATE patch): crash-safe. The new slot 0, its menu record and the
   *  build stamp are first written as ONE pending record (`simpre:<code>:info:pending`), then applied; a crash anywhere is
   *  finished on the next open, so the ring is never rotated twice and a copy is never lost or mislabelled. */
  async beforeOpen(code: string, saved: string | undefined): Promise<boolean> {
    const pendingKey = pendingInfoKey(code);
    const finish = async (p: { saved: string; infos: PreInfo[]; build: string }) => {
      await this.store.put(preKey(code, 0), p.saved);
      await this.store.put(preInfoKey(code), JSON.stringify(p.infos));
      await this.store.put(verKey(code), p.build);
      if (this.store.del) await this.store.del(pendingKey);
      else await this.store.put(pendingKey, '');
    };
    const raw = await this.store.get(pendingKey);
    if (raw) {
      const p = JSON.parse(raw) as { saved: string; infos: PreInfo[]; build: string };
      if (!p || typeof p.saved !== 'string' || typeof p.build !== 'string' || !Array.isArray(p.infos)) throw new Error('Invalid pre-migration pending record');
      await finish(p);
    }
    const last = await this.store.get(verKey(code));
    if (last === this.build) return !!raw;
    if (saved === undefined) {
      await this.store.put(verKey(code), this.build);
      return !!raw;
    }
    const infos = (await this.info(code)).filter((x) => x.slot + 1 < PRE_SLOTS).map((x) => ({ ...x, slot: x.slot + 1 }));
    infos.unshift({ slot: 0, from: last ?? 'unknown', to: this.build, at: this.now() });
    // slot 1 is written before the pending record: if that write fails, slot 0 is untouched and repeating is harmless
    for (let i = PRE_SLOTS - 1; i > 0; i--) {
      const older = await this.store.get(preKey(code, i - 1));
      if (older !== undefined) await this.store.put(preKey(code, i), older);
    }
    const pending = { saved, infos, build: this.build };
    await this.store.put(pendingKey, JSON.stringify(pending));
    await finish(pending);
    return true;
  }

  /** The kept copies, newest first. */
  async info(code: string): Promise<PreInfo[]> {
    try {
      const raw = await this.store.get(preInfoKey(code));
      const v = raw === undefined ? [] : (JSON.parse(raw) as PreInfo[]);
      return Array.isArray(v) ? v.filter((x) => x && Number.isInteger(x.slot) && x.slot >= 0 && x.slot < PRE_SLOTS) : [];
    } catch {
      return [];
    }
  }

  /** Put copy `slot` back as the room's world (the current one is kept under `simbad:`). The caller restarts the room. */
  async restore(code: string, slot: number): Promise<boolean> {
    if (!Number.isInteger(slot) || slot < 0 || slot >= PRE_SLOTS) return false;
    const copy = await this.store.get(preKey(code, slot));
    if (copy === undefined) return false;
    const current = await this.store.get('sim:' + code);
    if (current === copy) return true; // ==== LIVEOPS ==== W2-05 (Agent05 #1036): restoring the copy the room already has changes nothing
    if (current !== undefined) await this.store.put(await freeUndoKey(this.store, `simbad:${code}:${this.now()}`, current), current); // ==== LIVEOPS ==== W2-05: an earlier undo at the same clock tick is never overwritten
    await this.store.put('sim:' + code, copy);
    return true;
  }

  async drop(code: string): Promise<void> {
    for (let i = 0; i < PRE_SLOTS; i++) await this.store.del?.(preKey(code, i));
    await this.store.del?.(preInfoKey(code));
    await this.store.del?.(pendingInfoKey(code)); // ==== LIVEOPS ==== W2-05 stage 2
    await this.store.del?.(verKey(code));
  }
}

// ==== LIVEOPS begin ==== W2-05: undo keys are unique — `<base>`, then `<base>.1`, `<base>.2`… (a key that already holds the same bytes is reused)
export async function freeUndoKey(store: Store, base: string, bytes: string): Promise<string> {
  for (let i = 0; i < 1000; i++) {
    const key = i === 0 ? base : `${base}.${i}`;
    const had = await store.get(key);
    if (had === undefined || had === bytes) return key;
  }
  return `${base}.${Date.now()}`;
}
// ==== LIVEOPS end ====
