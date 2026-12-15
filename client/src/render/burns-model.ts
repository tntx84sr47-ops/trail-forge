/**
 * GFX-BURNS — pure placement (no three.js) for old fire scars in the v2 Moontrail woods. Woods burn now and then
 * (lightning, a dry summer); years later the scar is still there: a patch of dark charred ground, black snags of the
 * trees that died standing, and the first life coming back — fireweed (rosebay willowherb) in pink drifts, the classic
 * plant of burnt ground, and young birches, the first trees to return. Burns lie in openings of the woods (high wood
 * density, but few standing trees: the renderer checks the real trees with windthrow-model's TreeIndex, so no live tree
 * stands in a burn). Deterministic per world (seed, cell); decorative only.
 */
import type { TreeIndex } from './windthrow-model.ts';

export interface BurnEnv {
  height(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  density(x: number, z: number): number;
  region(x: number, z: number): string;
  camp: { x: number; z: number };
  keep?: readonly { x: number; z: number; r: number }[];
}

export const BURN = {
  /** One candidate per cell (m), kept with this chance. */
  cell: 120,
  chance: 0.6,
  tries: 10,
  /** In the woods (density at least this), on gentle ground, never near the camp. */
  minDensity: 0.35,
  maxSlope: 16,
  campClear: 120,
  /** Patch radius range (m), and how ragged its edge is (share of the radius). */
  rMin: 11,
  rMax: 20,
  ragged: 0.28,
  /** Standing trees allowed inside the patch (TreeIndex), so a burn sits in an opening. */
  maxTrees: 1,
  /** ...but at least this many within `ringR` m beyond its radius: the wood round the scar still stands. */
  ringTrees: 3,
  ringR: 25,
  /** Snags, fireweed and birch saplings per burn. */
  snags: [4, 9] as const,
  fireweedPerM2: 0.3,
  saplings: [5, 12] as const,
  /** B2: fire-felled logs (lying near one way, the way the fire wind blew) and black stumps per burn. */
  logs: [2, 5] as const,
  logLen: [4, 7] as const,
  stumps: [3, 7] as const,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). */
  reach: { low: 0, medium: 120, high: 170, ultra: 220 } as Readonly<Record<string, number>>,
  regions: ['forest', 'ridge', 'lake', 'wild', 'meadow'] as readonly string[],
} as const;

export const burnsOn = (search: string): boolean => new URLSearchParams(search).get('burns') !== '0';

export type BurnItemKind = 'snag' | 'fireweed' | 'sapling' | 'log' | 'stump';

export interface BurnItem {
  kind: BurnItemKind;
  x: number;
  z: number;
  yaw: number;
  /** size factor (snag: height m, log: length m (x, z is its middle, yaw its direction), fireweed, sapling and stump: ~1) */
  s: number;
  tint: number;
}

export interface Burn {
  x: number;
  z: number;
  r: number;
  /** radius multipliers round the patch (the ragged edge), EDGE_N of them */
  edge: number[];
  /** 0..1: how far the regrowth has come (more fireweed and taller birches in older burns) */
  age: number;
  items: BurnItem[];
}

export const EDGE_N = 24;

function hash01(a: number, b: number, c: number, d: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function slopeDeg(env: BurnEnv, x: number, z: number): number {
  const gx = (env.height(x + 1, z) - env.height(x - 1, z)) / 2, gz = (env.height(x, z + 1) - env.height(x, z - 1)) / 2;
  return (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
}

/** The patch's radius toward compass angle `a` (radians, atan2(dx, dz)). */
export function edgeAt(b: Burn, a: number): number {
  const t = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * EDGE_N;
  const i = Math.floor(t), u = t - i;
  const e0 = b.edge[i % EDGE_N]!, e1 = b.edge[(i + 1) % EDGE_N]!;
  return b.r * (e0 + (e1 - e0) * (u * u * (3 - 2 * u)));
}

/** Is (x, z) inside the burn (with its ragged edge)? */
export function inBurn(b: Burn, x: number, z: number, margin = 0): boolean {
  return Math.hypot(x - b.x, z - b.z) < edgeAt(b, Math.atan2(x - b.x, z - b.z)) - margin;
}

/**
 * The burn of cell (cx, cz), or null. `trees` (optional) is the index of the real standing trees: a candidate with more
 * than BURN.maxTrees of them inside the patch is dropped (no live tree in a burn).
 */
export function cellBurn(env: BurnEnv, seed: number, cx: number, cz: number, trees?: TreeIndex): Burn | null {
  const H = (k: number) => hash01(seed, cx, cz, 9100 + k);
  if (H(0) > BURN.chance) return null;
  for (let t = 0; t < BURN.tries; t++) {
    const x = (cx + 0.15 + 0.7 * H(1 + t * 2)) * BURN.cell, z = (cz + 0.15 + 0.7 * H(2 + t * 2)) * BURN.cell;
    if (!BURN.regions.includes(env.region(x, z))) continue;
    if (env.density(x, z) < BURN.minDensity) continue;
    if (Math.hypot(x - env.camp.x, z - env.camp.z) < BURN.campClear) continue;
    if (!env.ok(x, z) || slopeDeg(env, x, z) > BURN.maxSlope) continue;
    const r = BURN.rMin + (BURN.rMax - BURN.rMin) * H(40 + t);
    if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + r)) continue;
    if (trees && (trees.near(x, z, r).length > BURN.maxTrees || trees.near(x, z, r + BURN.ringR).length < BURN.ringTrees)) continue;
    const edge: number[] = [];
    for (let i = 0; i < EDGE_N; i++) edge.push(1 - BURN.ragged + BURN.ragged * 2 * H(100 + i) * (0.6 + 0.4 * Math.sin(i * 0.9 + H(99) * 6)));
    const b: Burn = { x, z, r, edge, age: H(60), items: [] };
    const HI = (k: number) => hash01(seed, cx, cz, 20000 + k);
    let k = 0;
    const place = (kind: BurnItemKind, margin: number, s: number, tries = 6): boolean => {
      for (let q = 0; q < tries; q++, k++) {
        const a = HI(k * 3) * Math.PI * 2, d = Math.sqrt(HI(k * 3 + 1)) * r;
        const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
        if (!inBurn(b, px, pz, margin) || !env.ok(px, pz)) continue;
        if (kind !== 'fireweed' && b.items.some((o) => o.kind !== 'fireweed' && solidDist(o, px, pz) < 2.2)) continue;
        b.items.push({ kind, x: px, z: pz, yaw: HI(k * 3 + 2) * Math.PI * 2, s, tint: HI(k * 7 + 5) });
        k++;
        return true;
      }
      return false;
    };
    const nSnag = BURN.snags[0] + Math.floor(H(70) * (BURN.snags[1] - BURN.snags[0] + 1));
    for (let i = 0; i < nSnag; i++) place('snag', 1.5, 3 + 4 * HI(500 + i));
    const nSap = Math.round((BURN.saplings[0] + (BURN.saplings[1] - BURN.saplings[0]) * b.age));
    for (let i = 0; i < nSap; i++) place('sapling', 1, (0.6 + 0.8 * b.age) * (0.75 + 0.5 * HI(600 + i)));
    // B2: fire-felled logs, lying near one way, both ends inside the scar and clear of the snags and saplings
    const fallYaw = H(90) * Math.PI * 2;
    const nLog = BURN.logs[0] + Math.floor(H(91) * (BURN.logs[1] - BURN.logs[0] + 1));
    for (let i = 0, got = 0; i < nLog * 5 && got < nLog; i++, k += 4) {
      const a = HI(k) * Math.PI * 2, d = Math.sqrt(HI(k + 1)) * r * 0.6;
      const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      const yaw = fallYaw + (HI(k + 2) - 0.5) * 0.9, len = BURN.logLen[0] + (BURN.logLen[1] - BURN.logLen[0]) * HI(k + 3);
      const ex = Math.sin(yaw) * len * 0.5, ez = Math.cos(yaw) * len * 0.5;
      if (!inBurn(b, px + ex, pz + ez, 0.8) || !inBurn(b, px - ex, pz - ez, 0.8)) continue;
      if (!env.ok(px, pz) || !env.ok(px + ex, pz + ez) || !env.ok(px - ex, pz - ez)) continue;
      const log: BurnItem = { kind: 'log', x: px, z: pz, yaw, s: len, tint: HI(k + 97) };
      if (b.items.some((o) => o.kind !== 'fireweed' && (o.kind === 'log' ? segDist(o, log) < 1 : solidDist(log, o.x, o.z) < 1.2))) continue;
      b.items.push(log);
      got++;
    }
    const nStump = BURN.stumps[0] + Math.floor(H(92) * (BURN.stumps[1] - BURN.stumps[0] + 1));
    for (let i = 0; i < nStump; i++) place('stump', 1, 0.7 + 0.6 * HI(800 + i));
    // fireweed in drifts: denser where a slow wave across the patch is high
    const nFw = Math.round(Math.PI * r * r * BURN.fireweedPerM2 * (0.6 + 0.6 * b.age));
    for (let i = 0; i < nFw; i++) {
      if (!place('fireweed', 0.5, 0.8 + 0.45 * HI(700 + i), 3)) continue;
      const last = b.items[b.items.length - 1]!;
      if (Math.sin((last.x - x) * 0.35 + H(80) * 6) * Math.cos((last.z - z) * 0.3) < -0.35) b.items.pop();
    }
    return b;
  }
  return null;
}

/** Distance from (x, z) to a solid item: to the log's axis, or to the item's foot. */
export function solidDist(o: BurnItem, x: number, z: number): number {
  if (o.kind !== 'log') return Math.hypot(o.x - x, o.z - z);
  const dx = Math.sin(o.yaw), dz = Math.cos(o.yaw);
  const t = Math.max(-o.s / 2, Math.min(o.s / 2, (x - o.x) * dx + (z - o.z) * dz));
  return Math.hypot(x - (o.x + dx * t), z - (o.z + dz * t));
}

/** Rough distance between two logs (sampled along the second). */
function segDist(a: BurnItem, b: BurnItem): number {
  let m = Infinity;
  for (let i = 0; i <= 8; i++) {
    const t = (i / 8 - 0.5) * b.s;
    m = Math.min(m, solidDist(a, b.x + Math.sin(b.yaw) * t, b.z + Math.cos(b.yaw) * t));
  }
  return m;
}

/** The burns of every cell of the world. */
export function burns(env: BurnEnv, seed: number, trees?: TreeIndex, half = 980): Burn[] {
  const out: Burn[] = [];
  const n = Math.ceil(half / BURN.cell);
  for (let cx = -n; cx < n; cx++) for (let cz = -n; cz < n; cz++) {
    const b = cellBurn(env, seed, cx, cz, trees);
    if (b) out.push(b);
  }
  return out;
}
