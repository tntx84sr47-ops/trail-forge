/* LEAD (owner idea S-455f725): offline save slots. Until now a device had ONE solo world per world version (v1 / v2) and
   "New world -> Play offline" silently continued the old one. A slot is a named solo world with its own autosave. The two legacy
   slots keep their old storage keys, so nothing that was saved before is touched: id '1' = `autosave` / `tf.autosave.v1`,
   id '2' = `autosave-v2` / `tf.autosave.v2`. This file is the pure part (no DOM, no IndexedDB) so root vitest can cover it. */

export const MAX_SOLO = 5;
export const SOLO_KEY = 'tf.solo.slots';
export const SOLO_ACTIVE_KEY = 'tf.solo.active';

export interface SoloSlot {
  id: string;
  name: string;
  v: 1 | 2;
  last: number;
}

export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

/** The slot a world version used before slots existed. */
export const legacyId = (v: 1 | 2): string => (v === 2 ? '2' : '1');
export const isLegacy = (id: string): boolean => id === '1' || id === '2';

/** IndexedDB key of a slot's autosave (legacy keys unchanged). */
export const idbKey = (id: string): string => (id === '1' ? 'autosave' : id === '2' ? 'autosave-v2' : `autosave-${id}`);
/** Synchronous localStorage mirror key (written when the page goes to the background). */
export const mirrorKey = (id: string): string => (id === '1' ? 'tf.autosave.v1' : id === '2' ? 'tf.autosave.v2' : `tf.autosave.${id}`);

const okId = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9]{1,12}$/.test(id);

export function loadSlots(store: KV): SoloSlot[] {
  try {
    const raw = JSON.parse(store.getItem(SOLO_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((s): s is SoloSlot => !!s && okId((s as SoloSlot).id) && Number.isFinite((s as SoloSlot).last))
      .map((s) => ({ id: s.id, name: String(s.name ?? '').slice(0, 24), v: s.v === 2 ? 2 : 1, last: s.last }));
  } catch {
    return [];
  }
}

export function saveSlots(store: KV, list: SoloSlot[]): void {
  try {
    store.setItem(SOLO_KEY, JSON.stringify(list));
  } catch {
    /* storage full: the autosaves themselves are in IndexedDB */
  }
}

/** Add or refresh a slot, most recently played first. Nothing is ever dropped here. */
export function touchSlot(list: SoloSlot[], s: Omit<SoloSlot, 'last'> & { last?: number }, now: number): SoloSlot[] {
  const prev = list.find((x) => x.id === s.id);
  return [{ ...prev, ...s, name: s.name || prev?.name || '', last: s.last ?? now }, ...list.filter((x) => x.id !== s.id)];
}

export const dropSlot = (list: SoloSlot[], id: string): SoloSlot[] => list.filter((x) => x.id !== id);

/** A fresh id that no slot uses (short, base-36 of the time, so it is a valid IndexedDB key part and a localStorage key part). */
export function newSlotId(list: SoloSlot[], now: number): string {
  let n = now;
  let id = 'n' + n.toString(36).slice(-6);
  while (list.some((x) => x.id === id)) id = 'n' + (++n).toString(36).slice(-6);
  return id;
}

/** Does a new solo world have to ask which old one to replace? */
export const soloAtCap = (list: SoloSlot[]): boolean => list.length >= MAX_SOLO;

/** Legacy slots found on disk but not yet on the list join it (oldest, so a named slot is never pushed below them by accident). */
export function withLegacy(list: SoloSlot[], found: Array<{ v: 1 | 2; at: number }>, name: (v: 1 | 2) => string): SoloSlot[] {
  let out = list;
  for (const f of found) {
    const id = legacyId(f.v);
    if (!out.some((x) => x.id === id)) out = [...out, { id, name: name(f.v), v: f.v, last: f.at }];
  }
  return out;
}

/** The slot "Continue" opens: the one chosen last (if it still exists), else the most recently played. */
export function lastSlot(list: SoloSlot[], activeId: string | null): SoloSlot | null {
  return list.find((x) => x.id === activeId) ?? [...list].sort((a, b) => b.last - a.last)[0] ?? null;
}
