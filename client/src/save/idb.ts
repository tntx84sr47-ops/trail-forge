import { serializeState, deserializeSave, type GameState } from '@shared/index.ts';

const DB = 'trail-frontier';
const STORE = 'saves';

/**
 * T-36 A4: one autosave slot per world version. v1 keeps the original keys untouched (family worlds are never
 * overwritten by a v2 world); v2 has its own. The slot follows `?world=` or the version last played on this device
 * (main.ts calls setAutosaveWorld once the boot version is known).
 */
const LAST_WORLD_KEY = 'tf.worldV.last';
function initialSlot(): 1 | 2 {
  try {
    const url = new URLSearchParams(location.search).get('world');
    if (url === '1' || url === '2') return url === '2' ? 2 : 1;
    return localStorage.getItem(LAST_WORLD_KEY) === '2' ? 2 : 1;
  } catch {
    return 1;
  }
}
let slot: 1 | 2 = initialSlot();
/** Select the autosave slot of a world version (and remember it as the last played one). */
export function setAutosaveWorld(v: 1 | 2): void {
  slot = v;
  try {
    localStorage.setItem(LAST_WORLD_KEY, String(v));
  } catch {
    /* private mode */
  }
}
export const lastPlayedWorld = (): string | null => {
  try {
    return localStorage.getItem(LAST_WORLD_KEY);
  } catch {
    return null;
  }
};
const keyOf = (v: 1 | 2 = slot) => (v === 2 ? 'autosave-v2' : 'autosave');
const mirrorKeyOf = (v: 1 | 2 = slot) => (v === 2 ? 'tf.autosave.v2' : 'tf.autosave.v1');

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

function mirrorGet(v: 1 | 2 = slot): AutosaveEntry | null {
  try {
    const raw = localStorage.getItem(mirrorKeyOf(v));
    return raw ? (JSON.parse(raw) as AutosaveEntry) : null;
  } catch {
    return null;
  }
}

async function idbGetEntry(v: 1 | 2 = slot): Promise<AutosaveEntry | null> {
  const db = await openDb();
  const entry = await new Promise<AutosaveEntry | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(keyOf(v));
    req.onsuccess = () => resolve((req.result as AutosaveEntry | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return entry;
}

/** Newest of the IndexedDB copy and the synchronous localStorage mirror written on backgrounding. */
export async function newestAutosaveCode(v: 1 | 2 = slot): Promise<string | null> {
  let idb: AutosaveEntry | null = null;
  try {
    idb = await idbGetEntry(v);
  } catch {
    idb = null;
  }
  const mirror = mirrorGet(v);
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
