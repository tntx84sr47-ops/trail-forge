import { serializeState, deserializeSave, type GameState } from '@shared/index.ts';
import { SOLO_ACTIVE_KEY, dropSlot, idbKey, legacyId, loadSlots, mirrorKey, saveSlots, touchSlot, withLegacy, type SoloSlot } from './solo-slots'; // LEAD S-455f725

const DB = 'trail-frontier';
const STORE = 'saves';

/**
 * T-36 A4: one autosave slot per world version. v1 keeps the original keys untouched (family worlds are never
 * overwritten by a v2 world); v2 has its own. The slot follows `?world=` or the version last played on this device
 * (main.ts calls setAutosaveWorld once the boot version is known).
 */
const LAST_WORLD_KEY = 'tf.worldV.last';
/** The solo world being played: one of the named slots (solo-slots.ts); the two legacy slots keep their old keys. */
let active: { id: string; v: 1 | 2 } = initialSlot();
function initialSlot(): { id: string; v: 1 | 2 } {
  try {
    const url = new URLSearchParams(location.search).get('world');
    if (url === '1' || url === '2') return { id: legacyId(url === '2' ? 2 : 1), v: url === '2' ? 2 : 1 };
    const id = localStorage.getItem(SOLO_ACTIVE_KEY);
    const hit = id ? loadSlots(localStorage).find((x) => x.id === id) : null;
    if (hit) return { id: hit.id, v: hit.v };
    const v = localStorage.getItem(LAST_WORLD_KEY) === '2' ? 2 : 1;
    return { id: legacyId(v), v };
  } catch {
    return { id: '1', v: 1 };
  }
}
const remember = (): void => {
  try {
    localStorage.setItem(LAST_WORLD_KEY, String(active.v));
    localStorage.setItem(SOLO_ACTIVE_KEY, active.id);
  } catch {
    /* private mode */
  }
};
/** Select the autosave slot of a world version (and remember it as the last played one). The slot in use stays when it already is that version. */
export function setAutosaveWorld(v: 1 | 2): void {
  if (active.v !== v) active = { id: legacyId(v), v };
  remember();
}
/** Play this named solo world: its own autosave from now on. */
export function selectSoloSlot(slot: Pick<SoloSlot, 'id' | 'v'>): void {
  active = { id: slot.id, v: slot.v };
  remember();
}
export const activeSoloSlot = (): string => active.id;
export const lastPlayedWorld = (): string | null => {
  try {
    return localStorage.getItem(LAST_WORLD_KEY);
  } catch {
    return null;
  }
};
const keyOf = (id: string = active.id) => idbKey(id);
const mirrorKeyOf = (id: string = active.id) => mirrorKey(id);
const slotOfVersion = (v?: 1 | 2): string => (v === undefined ? active.id : legacyId(v));

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPutAutosave(state: GameState): Promise<string> {
  const code = serializeState(state);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ code, at: Date.now() }, keyOf());
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return code;
}

export async function idbGetAutosave(): Promise<string | null> {
  const db = await openDb();
  const code = await new Promise<string | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(keyOf());
    req.onsuccess = () => resolve((req.result as { code?: string } | undefined)?.code ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return code;
}


interface AutosaveEntry {
  code: string;
  at: number;
}

function mirrorPut(code: string): void {
  try {
    localStorage.setItem(mirrorKeyOf(), JSON.stringify({ code, at: Date.now() } satisfies AutosaveEntry));
  } catch {
    /* quota or private mode: IDB copy still exists */
  }
}

function mirrorGet(id: string = active.id): AutosaveEntry | null {
  try {
    const raw = localStorage.getItem(mirrorKeyOf(id));
    return raw ? (JSON.parse(raw) as AutosaveEntry) : null;
  } catch {
    return null;
  }
}

async function idbGetEntry(id: string = active.id): Promise<AutosaveEntry | null> {
  const db = await openDb();
  const entry = await new Promise<AutosaveEntry | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(keyOf(id));
    req.onsuccess = () => resolve((req.result as AutosaveEntry | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return entry;
}

/** Newest of the IndexedDB copy and the synchronous localStorage mirror written on backgrounding. */
export async function newestAutosaveCode(v?: 1 | 2): Promise<string | null> {
  return newestSlotCode(slotOfVersion(v));
}

/** Same, for one named slot. */
export async function newestSlotCode(id: string): Promise<string | null> {
  let idb: AutosaveEntry | null = null;
  try {
    idb = await idbGetEntry(id);
  } catch {
    idb = null;
  }
  const mirror = mirrorGet(id);
  const best = [idb, mirror].filter((e): e is AutosaveEntry => !!e?.code).sort((a, b) => b.at - a.at)[0];
  return best?.code ?? null;
}

/** Restore progress at startup; returns true when a save was applied. */
export async function restoreAutosave(game: { command: (c: { type: 'importSave'; code: string; silent?: boolean }) => void }): Promise<boolean> {
  if (new URLSearchParams(location.search).has('new')) return false;
  const code = await newestAutosaveCode();
  if (!code || !deserializeSave(code)) return false;
  game.command({ type: 'importSave', code, silent: true });
  return true;
}

/** Persist every 15 s and immediately when the page goes to the background or closes. */
export function startAutosave(getState: () => GameState, everyMs = 15_000): () => void {
  const flush = () => {
    const code = serializeState(getState());
    noteActiveSlot();
    mirrorPut(code);
    void idbPutAutosave(getState()).catch((e) => console.warn('autosave', e));
  };
  const id = window.setInterval(flush, everyMs);
  const onVis = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', flush);
  return () => {
    window.clearInterval(id);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', flush);
  };
}


/** The slot being played is on the list (a legacy slot joins it on its first save). */
function noteActiveSlot(): void {
  try {
    const list = loadSlots(localStorage);
    const prev = list.find((x) => x.id === active.id);
    saveSlots(localStorage, touchSlot(list, { id: active.id, v: active.v, name: prev?.name ?? '' }, Date.now()));
  } catch {
    /* storage blocked */
  }
}

/** Every solo world on this device: the named slots plus the legacy v1 / v2 saves that exist (`nameOf` labels those). */
export async function listSoloSlots(nameOf: (v: 1 | 2) => string): Promise<SoloSlot[]> {
  const found: Array<{ v: 1 | 2; at: number }> = [];
  for (const v of [1, 2] as const) {
    let idb: AutosaveEntry | null = null;
    try {
      idb = await idbGetEntry(legacyId(v));
    } catch {
      idb = null;
    }
    const best = [idb, mirrorGet(legacyId(v))].filter((e): e is AutosaveEntry => !!e?.code).sort((a, b) => b.at - a.at)[0];
    if (best) found.push({ v, at: best.at });
  }
  const list = withLegacy(loadSlots(localStorage), found, nameOf);
  saveSlots(localStorage, list);
  return list;
}

/** Register a new named solo world (its autosave is created by the first flush) and make it the one being played. */
export function createSoloSlot(slot: Omit<SoloSlot, 'last'>): void {
  saveSlots(localStorage, touchSlot(loadSlots(localStorage), slot, Date.now()));
  selectSoloSlot(slot);
}

/** Delete one solo world for good (the caller asked the player twice). */
export async function deleteSoloSlot(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(keyOf(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* no IndexedDB: the mirror below is the only copy */
  }
  try {
    localStorage.removeItem(mirrorKeyOf(id));
  } catch {
    /* ignore */
  }
  saveSlots(localStorage, dropSlot(loadSlots(localStorage), id));
  if (active.id === id) active = { id: legacyId(active.v), v: active.v };
}
