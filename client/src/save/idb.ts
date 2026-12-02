import { serializeState, deserializeSave, type GameState } from '@shared/index.ts';

const DB = 'trail-frontier';
const STORE = 'saves';
const KEY = 'autosave';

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
    tx.objectStore(STORE).put({ code, at: Date.now() }, KEY);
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
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as { code?: string } | undefined)?.code ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return code;
}

const MIRROR_KEY = 'tf.autosave.v1';

interface AutosaveEntry {
  code: string;
  at: number;
}

function mirrorPut(code: string): void {
  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify({ code, at: Date.now() } satisfies AutosaveEntry));
  } catch {
    /* quota or private mode: IDB copy still exists */
  }
}

function mirrorGet(): AutosaveEntry | null {
  try {
    const raw = localStorage.getItem(MIRROR_KEY);
    return raw ? (JSON.parse(raw) as AutosaveEntry) : null;
  } catch {
    return null;
  }
}

async function idbGetEntry(): Promise<AutosaveEntry | null> {
  const db = await openDb();
  const entry = await new Promise<AutosaveEntry | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as AutosaveEntry | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return entry;
}

/** Newest of the IndexedDB copy and the synchronous localStorage mirror written on backgrounding. */
export async function newestAutosaveCode(): Promise<string | null> {
  let idb: AutosaveEntry | null = null;
  try {
    idb = await idbGetEntry();
  } catch {
    idb = null;
  }
  const mirror = mirrorGet();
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
