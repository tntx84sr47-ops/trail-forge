/** P11 — photo mode album lives ONLY in IndexedDB (never in the repo). */

const DB = 'trail-frontier';
const STORE = 'photos';
const KEY = 'album';

export interface PhotoEntry {
  id: string;
  at: number;
  frame: string;
  stickers: string[];
  /** JPEG data URL (device-only). */
  dataUrl: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listPhotos(): Promise<PhotoEntry[]> {
  const db = await openDb();
  const rows = await new Promise<PhotoEntry[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as PhotoEntry[] | undefined) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows;
}

export async function addPhoto(entry: Omit<PhotoEntry, 'id' | 'at'>): Promise<PhotoEntry> {
  const full: PhotoEntry = {
    ...entry,
    id: `ph_${Date.now().toString(36)}`,
    at: Date.now(),
  };
  const db = await openDb();
  const prev = await new Promise<PhotoEntry[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(KEY);
    req.onsuccess = () => resolve((req.result as PhotoEntry[] | undefined) ?? []);
    req.onerror = () => reject(req.error);
  });
  const next = [...prev, full].slice(-40);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(next, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return full;
}

export const PHOTO_FRAMES = ['plain', 'oak', 'moon', 'trail'] as const;
export const PHOTO_STICKERS = ['🌲', '🐴', '🌙', '⭐', '🏕️', '🦋'] as const;
