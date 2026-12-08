/* LEAD (owner decision 2026-12-07, S-b6a5199): a family keeps up to 5 worlds; new worlds are created in world v2.
   Creating a 6th asks which old world to replace: an explicit choice AND a confirm, never automatic ("family worlds are never
   auto-deleted" still holds). This file is the pure part (no DOM, no network) so root vitest can cover it; flow.ts / start-ui.ts use it. */
import type { StorageLike } from './profiles';

export const MAX_WORLDS = 5;
export const WORLDS_KEY = 'tf_worlds';

export interface KnownWorld {
  code: string;
  name: string;
  mapId: 'moontrail' | 'florida';
  worldV: 1 | 2;
  seed: number;
  /** true: created on this device by this profile (it is the host: it may delete it); false: joined (it can only leave);
   *  undefined: remembered from before this list existed (host unknown: a delete is tried, `host_only` means leave). */
  mine?: boolean;
  last: number;
}

const isWorld = (w: unknown): w is KnownWorld => {
  const x = w as Partial<KnownWorld> | null;
  return !!x && typeof x.code === 'string' && /^[A-Z0-9]{4,8}$/.test(x.code) && Number.isFinite(x.seed) && Number.isFinite(x.last);
};

export function loadWorlds(store: StorageLike): KnownWorld[] {
  try {
    const raw = JSON.parse(store.getItem(WORLDS_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter(isWorld).map((w) => ({ ...w, worldV: w.worldV === 2 ? 2 : 1, name: String(w.name ?? '').slice(0, 24) })) : [];
  } catch {
    return [];
  }
}

export function saveWorlds(store: StorageLike, list: KnownWorld[]): void {
  try {
    store.setItem(WORLDS_KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the single-world pointer still works */
  }
}

/** Add or refresh a world (most recent first). Nothing is ever dropped here: the cap is enforced by the UI before creating. */
export function rememberWorld(list: KnownWorld[], w: Omit<KnownWorld, 'last'>, now: number): KnownWorld[] {
  const prev = list.find((x) => x.code === w.code);
  const merged: KnownWorld = { ...prev, ...w, mine: w.mine ?? prev?.mine, last: now };
  return [merged, ...list.filter((x) => x.code !== w.code)];
}

export const forgetWorld = (list: KnownWorld[], code: string): KnownWorld[] => list.filter((x) => x.code !== code);

/** Worlds that count toward the family's 5: the ones this device created (or cannot tell). Joined worlds are somebody else's. */
export const ownedCount = (list: KnownWorld[]): number => list.filter((w) => w.mine !== false).length;

/** Must creating one more world ask which old world to replace? */
export const atWorldCap = (list: KnownWorld[]): boolean => ownedCount(list) >= MAX_WORLDS;

/** The worlds a player may pick to replace: only the ones that count toward the cap, oldest first (a hint, never a default). */
export const replaceable = (list: KnownWorld[]): KnownWorld[] => list.filter((w) => w.mine !== false).sort((a, b) => a.last - b.last);

/** The world version for a brand-new world. Owner: v2. Automated browsers keep v1 (the lanes' e2e suites are tuned on v1) unless `?world=auto`/`2`. */
export function newWorldVersion(o: { automated: boolean; url?: string | null }): 1 | 2 {
  if (o.url === '1') return 1;
  if (o.url === '2' || o.url === 'auto') return 2;
  return o.automated ? 1 : 2;
}
