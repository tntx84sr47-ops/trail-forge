import type { Buildable, BuildId, BuildMat, ItemId } from './data.ts';
import type { PlacedBuild } from './types.ts';

/** One in-game day, in simulation seconds (matches the ward upkeep clock). */
export const DAY_SEC = 120;

export const MAT_HP: Record<BuildMat, number> = { wood: 100, stone: 300, metal: 600 };

/** Share of max durability lost per game day outside a paid territory. */
export const MAT_DECAY_PER_DAY: Record<BuildMat, number> = { wood: 0.08, stone: 0.025, metal: 0.008 };

/** Decay multiplier inside an active, paid territory. */
export const WARD_DECAY_MUL = 0.2;
/** Decay multiplier when the territory upkeep has lapsed. */
export const LAPSED_DECAY_MUL = 2;

export const UPKEEP_MAX_DAYS = 9;
export const UPKEEP_DAYS_PER_PAYMENT = 3;
export const UPKEEP_COST: Partial<Record<ItemId, number>> = { wood: 4, scrap: 1 };

/** Pieces that cannot stand without a foundation chain. */
export const NEEDS_SUPPORT: ReadonlySet<BuildId> = new Set<BuildId>(['wall', 'door', 'window', 'roof', 'stairs']);
/** Pieces that pass support on to their neighbours. */
const CARRIES_SUPPORT: ReadonlySet<BuildId> = new Set<BuildId>(['foundation', 'wall', 'door', 'window']);
export const LOCKABLE: ReadonlySet<BuildId> = new Set<BuildId>(['door', 'gate', 'crate']);
export const OPENABLE: ReadonlySet<BuildId> = new Set<BuildId>(['door', 'gate']);

const SUPPORT_REACH = 2.3;
const SUPPORT_REACH_Y = 2.8;

export function maxHp(mat: BuildMat): number {
  return MAT_HP[mat];
}

export function hpOf(b: PlacedBuild): number {
  return b.hp ?? maxHp(b.mat);
}

export function isPlayerBuilt(b: PlacedBuild): boolean {
  return !b.native && !b.villageBuildingType && !b.stage;
}

/** Price of a piece in a given material: stone and metal swap the wood for harder stock. */
export function buildCost(def: Buildable, mat: BuildMat): Partial<Record<ItemId, number>> {
  if (mat === 'wood') return def.cost;
  const out: Partial<Record<ItemId, number>> = {};
  for (const [k, v] of Object.entries(def.cost) as [ItemId, number][]) {
    if (k !== 'wood') {
      out[k] = (out[k] ?? 0) + v;
      continue;
    }
    if (mat === 'stone') out.stone = (out.stone ?? 0) + Math.ceil(v * 1.5);
    else out.scrap = (out.scrap ?? 0) + v;
  }
  return out;
}

function near(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
  return Math.hypot(a.x - b.x, a.z - b.z) <= SUPPORT_REACH && Math.abs(a.y - b.y) <= SUPPORT_REACH_Y;
}

/** Uids of pieces that are held up by a chain to a foundation (or to a village building). */
export function supportedSet(builds: readonly PlacedBuild[]): Set<string> {
  const ok = new Set<string>();
  const queue: PlacedBuild[] = [];
  for (const b of builds) {
    if (NEEDS_SUPPORT.has(b.id) && isPlayerBuilt(b)) continue;
    ok.add(b.uid);
    if (CARRIES_SUPPORT.has(b.id)) queue.push(b);
  }
  while (queue.length) {
    const cur = queue.pop()!;
    for (const b of builds) {
      if (ok.has(b.uid) || !NEEDS_SUPPORT.has(b.id) || !near(cur, b)) continue;
      ok.add(b.uid);
      if (CARRIES_SUPPORT.has(b.id)) queue.push(b);
    }
  }
  return ok;
}

/** Would a new piece of this kind at (x,y,z) have support from the existing structure? */
export function placementSupported(
  builds: readonly PlacedBuild[],
  id: BuildId,
  x: number,
  y: number,
  z: number,
): boolean {
  if (!NEEDS_SUPPORT.has(id)) return true;
  const ok = supportedSet(builds);
  const probe = { x, y, z };
  return builds.some((b) => ok.has(b.uid) && (CARRIES_SUPPORT.has(b.id) || id === 'roof') && near(b, probe));
}

/** Pieces that fall because their support is gone. */
export function unsupported(builds: readonly PlacedBuild[]): PlacedBuild[] {
  const ok = supportedSet(builds);
  return builds.filter((b) => !ok.has(b.uid));
}

export function decayRate(mat: BuildMat, territory: 'none' | 'paid' | 'lapsed'): number {
  const mul = territory === 'paid' ? WARD_DECAY_MUL : territory === 'lapsed' ? LAPSED_DECAY_MUL : 1;
  return MAT_DECAY_PER_DAY[mat] * mul;
}

export function inTerritory(
  ward: { on: boolean; upkeepDays: number; radius: number },
  camp: { x: number; z: number },
  b: { x: number; z: number },
): 'none' | 'paid' | 'lapsed' {
  if (!ward.on || Math.hypot(b.x - camp.x, b.z - camp.z) > ward.radius) return 'none';
  return ward.upkeepDays > 0 ? 'paid' : 'lapsed';
}

export function canAccess(b: PlacedBuild, playerId: string): boolean {
  return !b.locked || !b.owner || b.owner === playerId;
}
