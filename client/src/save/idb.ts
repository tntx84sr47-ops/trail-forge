import { serializeState, type GameState } from '@shared/index.ts';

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

/** Call from main loop — persists every 15s. */
export function startAutosave(getState: () => GameState, everyMs = 15_000): () => void {
  const id = window.setInterval(() => {
    void idbPutAutosave(getState()).catch((e) => console.warn('autosave', e));
  }, everyMs);
  return () => window.clearInterval(id);
}
