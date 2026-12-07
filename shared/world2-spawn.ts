/**
 * World v2 spawn (Grok, after T-23): resource nodes and wildlife over the WHOLE 2.2 km map, not only around the camp.
 *
 * Why a separate module: the v1 `spawnResources()` / `spawnFauna()` in create-game.ts lay everything out in rings around the camp
 * (radius < 200 m) and gate every node with `5.2 < y < 22`. On the v2 terrain about a third of the land is higher than 22
 * (forest 36 m, ridge up to 190 m), so a plain port would leave the forest and the ridge empty. Here the height band is per biome.
 *
 * Pure and deterministic: its own seeded RNG (`createRng(seed ^ salt)`), no clocks, no DOM, never touches the game RNG, so
 * wiring it in cannot change the v1 world. Only `shared/` imports (three-free), so root vitest and the server can run it.
 *
 * Wiring (lead, in create-game.ts, v2 only):
 *   resources: worldV === 2 ? [...spawnResources(), ...spawnWorld2Resources(ctx)] : spawnResources()
 *   animals:   worldV === 2 ? [...spawnFauna(mapId), ...spawnWorld2Animals(ctx)] : spawnFauna(mapId)
 * Ids are `w2r<n>` / `w2a<n>`, so they never collide with `r<n>` / `a<n>`.
 */
import { createRng } from './rng.ts';
import { ANIMALS, PLANTS } from './data.ts';
import type { ResourceKind } from './data.ts';
import type { AnimalState, MapId, ResourceNode } from './types.ts';
import { regionAt as polygonRegionAt } from './world/regions.ts';
import { createHeightContext } from './terrain.ts';
import { WORLD2_PLAY_HALF } from './world/model.ts';
import type { World2Model } from './world/index.ts';

export type RegionId = 'lake' | 'forest' | 'meadow' | 'ridge' | 'lighthouse' | 'wild';

export interface World2Ctx {
  seed: number;
  mapId?: MapId;
  heightAt: (x: number, z: number) => number;
  camp: { x: number; z: number };
  lake: { x: number; z: number };
  /** Village centres and radii: nothing spawns inside (they place their own fields and trees). */
  villages?: readonly { center: { x: number; z: number }; radius: number }[];
  /** Half extent of the map in metres (the v2 map is 2.2 km wide). */
  half?: number;
  /** Nothing from this module within this radius of the camp: the v1 spawner already covers the camp (default 110 m). */
  coreRadius?: number;
}

export const WORLD2_HALF = 1100;
export const LAKE_CLEAR_R = 98;
export const GROUND_MIN_Y = 5.2;
/** The v1 band, kept for lowlands. */
export const GROUND_MAX_Y = 22;

/** Upper height per region: the v1 band would empty the forest and ridge. */
const REGION_MAX_Y: Record<RegionId, number> = { lake: 22, meadow: 22, lighthouse: 22, wild: 40, forest: 95, ridge: 175 };
/** Steepest allowed rise over 4 m (nodes do not hang on cliffs). */
const MAX_SLOPE = 1.7;

type Mix = Partial<Record<Exclude<ResourceKind, 'carcass'>, number>>;
const RESOURCE_MIX: Record<RegionId, Mix> = {
  lake: { fiber: 4, tree: 2, stone: 1, scrap: 0.6 },
  forest: { tree: 7, fiber: 2, stone: 1, scrap: 0.4 },
  meadow: { fiber: 5, tree: 1.2, stone: 1, scrap: 1 },
  ridge: { stone: 6, scrap: 1.6, tree: 1 },
  lighthouse: { scrap: 3, fiber: 2, tree: 1.6, stone: 1 },
  wild: { tree: 2, stone: 2, fiber: 2, scrap: 0.8 },
};

/** Land animals by region (moontrail kinds; filtered by what the map really has). T-33 T33b: checked against the
 *  region packs (data/regions/*.json faunaWeights.day): the Moontrail kinds a pack lists that this table lacked are
 *  added; the rest of the table is kept (see docs/world/T33-REGION-MIX.md). */
const LAND_MIX: Record<RegionId, Record<string, number>> = {
  lake: { deer: 2, rabbit: 2, fox: 1 },
  forest: { deer: 3, boar: 3, wolf: 1.2, fox: 1.5, elk: 1, rabbit: 1.5 }, // T-33 T33b: rabbit from the forest pack
  meadow: { deer: 3, rabbit: 4, elk: 2, fox: 1 },
  ridge: { elk: 2, wolf: 1.4, fox: 1, deer: 1 }, // T-33 T33b: deer from the ridge pack
  lighthouse: { rabbit: 2, fox: 1, deer: 1 },
  wild: { deer: 2, boar: 1.5, rabbit: 2, fox: 1 },
};

/** The biome at a point: the authored region polygon of data/world-map.json (T-36 A3), open wild land between polygons. */
export function regionAt(x: number, z: number): RegionId {
  const h = polygonRegionAt(x, z);
  return h.inside ? h.id : 'wild';
}

/** The v2 model for this context (memoised per seed and map in terrain.ts): roads, rivers, safe and spawn zones. */
const models = new WeakMap<World2Ctx, World2Model | null>();
function modelOf(ctx: World2Ctx): World2Model | null {
  let m = models.get(ctx);
  if (m === undefined) {
    m = createHeightContext(ctx.seed, ctx.mapId ?? 'moontrail', 2).world2 ?? null;
    models.set(ctx, m);
  }
  return m;
}

/** Predators keep this far beyond a safe zone (camp, villages), so families meet them only out on the trails' wild side. */
export const PREDATOR_SAFE_GAP = 30;
const PREDATORS = new Set(['wolf', 'boar']);

/**
 * Deterministic quota pick: the kind furthest below its share of the mix so far (cells counted, not nodes);
 * `u` only breaks ties, so the region's kinds follow the table closely however few cells it has.
 */
function pickQuota(mix: Record<string, number>, seen: Record<string, number>, u: number): string {
  const keys = Object.keys(mix);
  const total = keys.reduce((a, k) => a + mix[k]!, 0);
  const n = keys.reduce((a, k) => a + (seen[k] ?? 0), 0) + 1;
  let best = keys[0]!;
  let bestGap = -Infinity;
  keys.forEach((k, i) => {
    const gap = (mix[k]! / total) * n - (seen[k] ?? 0) + ((u + i * 0.618) % 1) * 1e-3;
    if (gap > bestGap) {
      bestGap = gap;
      best = k;
    }
  });
  seen[best] = (seen[best] ?? 0) + 1;
  return best;
}

const pickWeighted = (mix: Record<string, number>, u: number): string => {
  const keys = Object.keys(mix);
  const total = keys.reduce((a, k) => a + mix[k]!, 0);
  let t = u * total;
  for (const k of keys) {
    t -= mix[k]!;
    if (t <= 0) return k;
  }
  return keys[keys.length - 1]!;
};

/** Ground a resource or animal may stand on: dry, in the biome's height band, not on a cliff, outside the lake, camp core and villages. */
export function okGround(ctx: World2Ctx, x: number, z: number): boolean {
  // W10 soak: players are walled in at WORLD2_PLAY_HALF (990), so nothing spawns beyond it (was 1088: ~170 nodes and
  // ~30 animals per world out of reach). Inner positions and the RNG sequence of the cells are unchanged.
  const half = Math.min(ctx.half ?? WORLD2_HALF, WORLD2_PLAY_HALF + 6);
  if (Math.abs(x) > half - 12 || Math.abs(z) > half - 12) return false;
  if (Math.hypot(x - ctx.lake.x, z - ctx.lake.z) < LAKE_CLEAR_R) return false;
  if (Math.hypot(x - ctx.camp.x, z - ctx.camp.z) < (ctx.coreRadius ?? 110)) return false;
  for (const v of ctx.villages ?? []) if (Math.hypot(x - v.center.x, z - v.center.z) < v.radius + 10) return false;
  const w = modelOf(ctx);
  if (w) {
    // Not on a trail (the path stays clear) and not in a river channel or on its wet bank.
    const rd = w.roadAt(x, z);
    if (rd && rd.d < rd.road.halfWidth + 1.5) return false;
    const rv = w.riverAt(x, z);
    if (rv && rv.d < rv.river.width / 2 + 2) return false;
  }
  const y = ctx.heightAt(x, z);
  if (!(y > GROUND_MIN_Y && y < REGION_MAX_Y[regionAt(x, z)])) return false;
  const rise = Math.max(Math.abs(ctx.heightAt(x + 4, z) - y), Math.abs(ctx.heightAt(x, z + 4) - y));
  return rise < MAX_SLOPE * 4;
}

const CELL_RES = 60;
const P_RES = 0.42;
const CELL_FAUNA = 120;
const P_FAUNA = 0.4;

export function spawnWorld2Resources(ctx: World2Ctx): ResourceNode[] {
  const rng = createRng((ctx.seed ^ 0x2e5c0a11) >>> 0);
  // T-36 W2: per-region quota so even a small region (the lake: ~15 cells) matches its RESOURCE_MIX share
  const quota: Partial<Record<RegionId, Record<string, number>>> = {};
  const half = ctx.half ?? WORLD2_HALF;
  const out: ResourceNode[] = [];
  let id = 0;
  const n = Math.ceil((half * 2) / CELL_RES);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      // The draws are made for every cell in a fixed order, so a rejected cell never shifts the sequence of the next one.
      const roll = rng.next();
      const jx = rng.next();
      const jz = rng.next();
      const kindU = rng.next();
      const countU = rng.next();
      const cx = -half + (i + jx) * CELL_RES;
      const cz = -half + (j + jz) * CELL_RES;
      if (roll > P_RES || !okGround(ctx, cx, cz)) continue;
      const region = regionAt(cx, cz);
      const kind = pickQuota(RESOURCE_MIX[region] as Record<string, number>, (quota[region] ??= {}), kindU) as ResourceKind;
      const count = kind === 'tree' ? 2 + Math.floor(countU * 4) : 2 + Math.floor(countU * 3);
      const spread = kind === 'stone' ? 2.6 : 3.4;
      const maxHp = PLANTS.resources[kind]?.maxHp ?? 3;
      for (let k = 0; k < count; k++) {
        const a = rng.next() * Math.PI * 2;
        const d = rng.next() * spread;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        if (!okGround(ctx, x, z)) continue;
        out.push({ id: `w2r${id++}`, kind, x, y: ctx.heightAt(x, z), z, hp: maxHp, maxHp, respawn: 0 });
      }
    }
  }
  return out;
}

export function spawnWorld2Animals(ctx: World2Ctx): AnimalState[] {
  const rng = createRng((ctx.seed ^ 0x7a1d4e93) >>> 0);
  const half = ctx.half ?? WORLD2_HALF;
  const have = new Set<string>(ANIMALS[ctx.mapId ?? 'moontrail'].land);
  const out: AnimalState[] = [];
  let id = 0;
  const push = (kind: string, x: number, z: number, yOff: number, anim: string) =>
    out.push({ id: `w2a${id++}`, kind, x, y: ctx.heightAt(x, z) + yOff, z, yaw: rng.next() * Math.PI * 2, anim, fear: 0 });
  const model = modelOf(ctx);
  const predatorOk = (kind: string, x: number, z: number) =>
    !PREDATORS.has(kind) || !(model?.safeZones ?? []).some((s) => Math.hypot(x - s.x, z - s.z) < (s.radius ?? 0) + PREDATOR_SAFE_GAP);
  const n = Math.ceil((half * 2) / CELL_FAUNA);
  // T-33 T33b: herds per region by quota (as resources since W2): a region with few herds (the forest has ~5) still
  // shows its table's kinds instead of whatever a weighted roll happened to give
  const herdQuota: Partial<Record<RegionId, Record<string, number>>> = {};
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const roll = rng.next();
      const jx = rng.next();
      const jz = rng.next();
      const kindU = rng.next();
      const countU = rng.next();
      const cx = -half + (i + jx) * CELL_FAUNA;
      const cz = -half + (j + jz) * CELL_FAUNA;
      if (roll > P_FAUNA || !okGround(ctx, cx, cz)) continue;
      const region = regionAt(cx, cz);
      const mix = Object.fromEntries(Object.entries(LAND_MIX[region]).filter(([k]) => have.has(k)));
      if (!Object.keys(mix).length) continue;
      const kind = pickQuota(mix, (herdQuota[region] ??= {}), kindU);
      // Wolves hunt in pairs at most; the rest graze alone or in small groups.
      const count = kind === 'wolf' ? 2 : kind === 'rabbit' ? 2 + Math.floor(countU * 2) : 1 + Math.floor(countU * 3);
      for (let k = 0; k < count; k++) {
        const a = rng.next() * Math.PI * 2;
        const d = 2 + rng.next() * 7;
        const x = cx + Math.cos(a) * d;
        const z = cz + Math.sin(a) * d;
        if (okGround(ctx, x, z) && predatorOk(kind, x, z)) push(kind, x, z, 0, 'walk');
      }
    }
  }
  // T-36 A3: every authored fauna zone of the map gets a herd of its region's animals (drawn after the cells, so the
  // cell sequence above is unchanged).
  for (const zone of model?.spawnZones ?? []) {
    const mix = Object.fromEntries(Object.entries(LAND_MIX[(zone.region as RegionId) ?? 'wild'] ?? LAND_MIX.wild).filter(([k]) => have.has(k)));
    const kindU = rng.next();
    if (!Object.keys(mix).length) continue;
    const r = zone.radius ?? 40;
    for (let h = 0; h < 2; h++) {
      const kind = pickWeighted(mix, (kindU + h * 0.37) % 1);
      const ha = rng.next() * Math.PI * 2;
      const hd = rng.next() * r * 0.5;
      const hx = zone.x + Math.cos(ha) * hd;
      const hz = zone.z + Math.sin(ha) * hd;
      const count = kind === 'wolf' ? 2 : 3 + Math.floor(rng.next() * 3);
      for (let k = 0; k < count; k++) {
        const a = rng.next() * Math.PI * 2;
        const d = 2 + rng.next() * 8;
        const x = hx + Math.cos(a) * d;
        const z = hz + Math.sin(a) * d;
        if (okGround(ctx, x, z) && predatorOk(kind, x, z)) push(kind, x, z, 0, 'walk');
      }
    }
  }
  // One bird flock per few cells, low above the ground, so the sky is not empty far from the camp.
  const birds = ANIMALS[ctx.mapId ?? 'moontrail'].bird;
  const flocks = Math.floor((half * 2) / 400) ** 2;
  for (let f = 0; f < flocks; f++) {
    const fx = rng.range(-half + 60, half - 60);
    const fz = rng.range(-half + 60, half - 60);
    const size = 4 + Math.floor(rng.next() * 3);
    if (!okGround(ctx, fx, fz) || !birds.length) continue;
    for (let b = 0; b < size; b++) {
      const a = (b / size) * Math.PI * 2;
      const r = 4 + (b % 4) * 2;
      push(birds[b % birds.length]!, fx + Math.cos(a) * r, fz + Math.sin(a) * r, 2.2 + (b % 4) * 0.7, 'fly');
    }
  }
  return out;
}
