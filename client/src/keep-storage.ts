/* ==== LIVEOPS ==== KEEP-1: ask the browser to keep the game's storage, so a family never loses its worlds.
   Without it, Safari in a normal tab deletes a site's localStorage AND IndexedDB after 7 days without a visit (ITP), and
   Chrome / Android may evict a site under storage pressure. That would take the offline worlds (IndexedDB), the
   "My worlds" list and the player token (the key to the worlds this phone hosts). `navigator.storage.persist()` asks
   to be exempt. Safari and Chrome decide silently; Firefox can show a prompt, so we ask only after the player's first
   tap, and at most once a week until the answer is yes. Home Screen web apps on iPhone are not subject to the 7-day
   rule, so the result there is usually "granted" already. No UI: the answer is recorded for QA (localStorage
   `tf.keep.v1`, <html data-tf-keep>). Pure logic in `keepDecision` (tested); the browser part is thin. */

export type KeepState = 'granted' | 'denied' | 'unsupported' | 'pending';
export interface KeepRecord {
  state: KeepState;
  /** When we last asked (ms). */
  at: number;
}
export const KEEP_KEY = 'tf.keep.v1';
export const ASK_EVERY_MS = 7 * 24 * 3600 * 1000;

interface StorageManagerLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}
interface KVLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export function readKeep(store: KVLike): KeepRecord | null {
  try {
    const j = JSON.parse(store.getItem(KEEP_KEY) ?? 'null') as KeepRecord | null;
    return j && typeof j.at === 'number' && typeof j.state === 'string' ? j : null;
  } catch {
    return null;
  }
}

/** Ask now? Not when already granted, and a refused / unanswered ask waits ASK_EVERY_MS. Pure. */
export function keepDecision(prev: KeepRecord | null, persisted: boolean, now: number): 'ask' | 'skip' {
  if (persisted) return 'skip';
  if (!prev) return 'ask';
  return now - prev.at >= ASK_EVERY_MS ? 'ask' : 'skip';
}

/** Check, and ask when due. Returns the state it recorded. Never throws. */
export async function keepStorage(sm: StorageManagerLike | undefined, store: KVLike, now = Date.now()): Promise<KeepState> {
  const rec = (state: KeepState, at: number): KeepState => {
    try {
      store.setItem(KEEP_KEY, JSON.stringify({ state, at }));
    } catch {
      /* storage full or blocked: nothing to keep then */
    }
    if (typeof document !== 'undefined') document.documentElement.dataset.tfKeep = state;
    return state;
  };
  const prev = readKeep(store);
  try {
    if (!sm?.persist || !sm.persisted) return rec('unsupported', prev?.at ?? now);
    const persisted = await sm.persisted();
    if (keepDecision(prev, persisted, now) === 'skip') return rec(persisted ? 'granted' : prev?.state ?? 'pending', persisted ? now : prev?.at ?? now);
    return rec((await sm.persist()) ? 'granted' : 'denied', now);
  } catch {
    return rec('pending', prev?.at ?? now);
  }
}

/** main.ts hook: after the first tap (or key), once per page. */
export function keepStorageAfterFirstTap(): void {
  if (typeof window === 'undefined') return;
  const go = () => {
    window.removeEventListener('pointerdown', go, true);
    window.removeEventListener('keydown', go, true);
    void keepStorage(navigator.storage as StorageManagerLike | undefined, localStorage);
  };
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
}
