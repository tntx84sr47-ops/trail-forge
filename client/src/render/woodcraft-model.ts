/**
 * GFX-WOODCRAFT — pure placement (no three.js) for the people's work in the v2 Moontrail woods. Villages burn
 * charcoal for their smiths: in a clearing of the wood a short walk out of each village stands a charcoal hearth — the
 * earth-covered kiln (a turf dome over a stack of billets, smoking while it chars), a flat black hearth ring round
 * it, a cordwood stack waiting for the next burn and the charcoal burner's bark hut. W1: the working hearths, one or
 * two per village. W2: the woodcutters' clearing nearer each village — log piles of felled trunks, a sawbuck with a
 * log on it, the chopping block among split firewood and the fresh pale stumps of the trees they took. Placed in an opening of the real trees (the renderer passes windthrow-model's TreeIndex of the
 * standing trees: no tree inside the site, the wood round it). Deterministic per world (seed, village id); decorative
 * only: no collision, nothing saved.
 */
import type { TreeIndex } from './windthrow-model.ts';
import type { WildEnv } from './wildsigns-model.ts';

export interface WoodEnv {
  height(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  density(x: number, z: number): number;
  region(x: number, z: number): string;
  camp: { x: number; z: number };
  keep?: readonly { x: number; z: number; r: number }[];
  villages: readonly { id: string; x: number; z: number; r: number }[];
}

export const WOOD = {
  /** Hearths per village. */
  perVillage: 2,
  /** Distance from the village's edge (m). */
  dMin: 45,
  dMax: 190,
  tries: 80,
  minDensity: 0.2,
  maxSlope: 9,
  campClear: 110,
  /** The site's radius: kept free of every keep circle, of the other hearths, and of trees (but `clearTrees` of them). */
  siteR: 8,
  clearTrees: 1,
  /** At least this many standing trees within `woodR` m: a clearing in a wood, not an open field. */
  woodTrees: 4,
  woodR: 55,
  /** Share of the hearths that are burning now (smoking); the others are cold, the kiln opened, charcoal in heaps. */
  burning: 0.65,
  /** Drawn within this many metres of the camera, per graphics quality (0 = off). Smoke is seen from farther. */
  reach: { low: 0, medium: 150, high: 210, ultra: 270 } as Readonly<Record<string, number>>,
} as const;

export const woodcraftOn = (search: string): boolean => new URLSearchParams(search).get('woodcraft') !== '0';

/** The parts of a hearth, in its own frame (x right, z forward = yaw): the kiln at the origin. */
export const LAYOUT = {
  kilnR: 2.3,
  kilnH: 1.5,
  hearthR: 4.4,
  stack: { x: 5.6, z: 0.8, len: 3.2 },
  hut: { x: -4.8, z: 2.4 },
} as const;

/** W2: the woodcutters' clearing, in its own frame: the chopping block at the origin. */
export const CUT = {
  perVillage: 1,
  dMin: 25,
  dMax: 120,
  salt: 7001,
  chipsR: 4.2,
  /** log piles (x, z, yaw offset), the sawbuck, fresh stumps round the clearing */
  piles: [[4.6, 1.5, 0], [4.2, -3.2, 0.25]] as const,
  buck: { x: -3.6, z: 1.6 },
  stumps: 6,
  stumpR: [5.5, 8.5] as const,
} as const;

export interface Cutting {
  village: string;
  x: number;
  z: number;
  yaw: number;
  tint: number;
  /** the fresh stumps (world positions) */
  stumps: { x: number; z: number; s: number }[];
}

/** W3: the bee yard, in its own frame: the skep shelter at the origin facing +z, the windbreak behind it. */
export const BEES = {
  dMin: 12,
  dMax: 140,
  salt: 9203,
  /** open ground first: wood density at most this (a forest village, all woods, gets a glade: the second pass), and
   * no standing tree within `clearR` m */
  maxDensity: 0.65,
  clearR: 7,
  logHives: [[-3.2, 1.2], [-3.9, -1.2], [3.3, 0.9]] as const,
  fenceR: 4.6,
  /** the windbreak's arc behind (−z), radians either side */
  fenceArc: 1.15,
} as const;

export interface BeeYard {
  village: string;
  x: number;
  z: number;
  yaw: number;
  tint: number;
}

export interface Hearth {
  village: string;
  x: number;
  z: number;
  yaw: number;
  burning: boolean;
  /** 0..1: variation (kiln size, stack length, tints) */
  tint: number;
}

function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h | 0;
}

function slopeDeg(env: WoodEnv, x: number, z: number): number {
  const gx = (env.height(x + 2, z) - env.height(x - 2, z)) / 4, gz = (env.height(x, z + 2) - env.height(x, z - 2)) / 4;
  return (Math.atan(Math.hypot(gx, gz)) * 180) / Math.PI;
}

/** World position of a point (lx, lz) of the hearth's own frame. */
export function partAt(h: { x: number; z: number; yaw: number }, lx: number, lz: number): { x: number; z: number } {
  const s = Math.sin(h.yaw), c = Math.cos(h.yaw);
  return { x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c };
}

const HEARTH_PARTS: readonly (readonly [number, number])[] = [[0, 0], [LAYOUT.stack.x, LAYOUT.stack.z], [LAYOUT.hut.x, LAYOUT.hut.z], [0, LAYOUT.hearthR], [0, -LAYOUT.hearthR]];

/** Is the spot good for a hearth (all its parts on good flat ground, clear of every keep circle and the camp)? */
export function siteOk(env: WoodEnv, x: number, z: number, yaw: number, parts: readonly (readonly [number, number])[] = HEARTH_PARTS, villageGap: number = WOOD.dMin - 5): boolean {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < WOOD.campClear) return false;
  if (env.density(x, z) < WOOD.minDensity) return false;
  if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + WOOD.siteR)) return false;
  if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + villageGap)) return false;
  const h = { x, z, yaw };
  for (const [lx, lz] of parts) {
    const p = partAt(h, lx, lz);
    if (!env.ok(p.x, p.z) || slopeDeg(env, p.x, p.z) > WOOD.maxSlope) return false;
  }
  return true;
}

/**
 * The hearths of every village. `trees` (optional): the real standing trees (a hearth sits in a clearing of a wood);
 * `avoid`: circles to keep clear of (GFX-BURNS' fire scars).
 */
export function hearths(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Hearth[] {
  const out: Hearth[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id);
    const want = WOOD.perVillage;
    for (let n = 0, got = 0; n < WOOD.tries && got < want; n++) {
      const H = (k: number) => hash01(seed, vh, n * 16 + k);
      const a = H(0) * Math.PI * 2, d = v.r + WOOD.dMin + (WOOD.dMax - WOOD.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      const yaw = H(2) * Math.PI * 2;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < WOOD.siteR * 4)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 0) + WOOD.siteR * 2)) continue;
      if (!siteOk(env, x, z, yaw)) continue;
      if (trees && (trees.near(x, z, WOOD.siteR).length > WOOD.clearTrees || trees.near(x, z, WOOD.woodR).length < WOOD.woodTrees)) continue;
      out.push({ village: v.id, x, z, yaw, burning: H(3) < WOOD.burning, tint: H(4) });
      got++;
    }
  }
  return out;
}

/** W2: the woodcutters' clearings, one per village, nearer than the hearths and clear of them. */
export function cuttings(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Cutting[] {
  const out: Cutting[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ CUT.salt;
    for (let n = 0, got = 0; n < WOOD.tries && got < CUT.perVillage; n++) {
      const H = (k: number) => hash01(seed, vh, n * 16 + k);
      const a = H(0) * Math.PI * 2, d = v.r + CUT.dMin + (CUT.dMax - CUT.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      // the clearing faces back toward its village (the way the logs go)
      const yaw = Math.atan2(v.x - x, v.z - z) + (H(2) - 0.5) * 0.8;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < WOOD.siteR * 4)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? WOOD.siteR * 2) + WOOD.siteR * 2)) continue;
      if (!siteOk(env, x, z, yaw, [[0, 0], ...CUT.piles.map(([px, pz]) => [px, pz] as const), [CUT.buck.x, CUT.buck.z]], CUT.dMin - 5)) continue;
      if (trees && (trees.near(x, z, WOOD.siteR).length > WOOD.clearTrees || trees.near(x, z, WOOD.woodR).length < WOOD.woodTrees)) continue;
      const c: Cutting = { village: v.id, x, z, yaw, tint: H(4), stumps: [] };
      for (let k = 0; k < CUT.stumps * 3 && c.stumps.length < CUT.stumps; k++) {
        const sa = H(20 + k) * Math.PI * 2, sd = CUT.stumpR[0] + (CUT.stumpR[1] - CUT.stumpR[0]) * H(40 + k);
        const sx = x + Math.sin(sa) * sd, sz = z + Math.cos(sa) * sd;
        if (!env.ok(sx, sz) || (env.keep ?? []).some((kk) => Math.hypot(kk.x - sx, kk.z - sz) < kk.r)) continue;
        if (trees && trees.near(sx, sz, 1.5).length) continue;
        if (c.stumps.some((o) => Math.hypot(o.x - sx, o.z - sz) < 2)) continue;
        // not under a log pile or the sawbuck
        if ([...CUT.piles.map(([px, pz]) => partAt(c, px, pz)), partAt(c, CUT.buck.x, CUT.buck.z)].some((p) => Math.hypot(p.x - sx, p.z - sz) < 3)) continue;
        c.stumps.push({ x: sx, z: sz, s: 0.8 + 0.5 * H(60 + k) });
      }
      out.push(c);
      got++;
    }
  }
  return out;
}

/** W3: one bee yard per village, on open ground near it, clear of the hearths, clearings and scars to avoid. */
export function beeYards(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): BeeYard[] {
  const out: BeeYard[] = [];
  const parts = [[0, 0], ...BEES.logHives.map(([x, z]) => [x, z] as const), [0, -BEES.fenceR], [BEES.fenceR * 0.9, -2], [-BEES.fenceR * 0.9, -2]] as const;
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ BEES.salt;
    let found = false;
    for (let n = 0; n < WOOD.tries * 2 && !found; n++) {
      const maxD = n < WOOD.tries ? BEES.maxDensity : 1;
      const H = (k: number) => hash01(seed, vh, n * 16 + k);
      const a = H(0) * Math.PI * 2, d = v.r + BEES.dMin + (BEES.dMax - BEES.dMin) * H(1);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      // the hives face away from the village, the windbreak toward it
      const yaw = Math.atan2(x - v.x, z - v.z) + (H(2) - 0.5) * 0.6;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? WOOD.siteR * 2) + WOOD.siteR)) continue;
      if (env.density(x, z) > maxD) continue;
      if (Math.hypot(x - env.camp.x, z - env.camp.z) < WOOD.campClear) continue;
      if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + WOOD.siteR)) continue;
      if (env.villages.some((w) => Math.hypot(w.x - x, w.z - z) < w.r + BEES.dMin - 2)) continue;
      const y = { x, z, yaw };
      if (parts.some(([lx, lz]) => {
        const p = partAt(y, lx, lz);
        return !env.ok(p.x, p.z) || slopeDeg(env, p.x, p.z) > WOOD.maxSlope;
      })) continue;
      if (trees && trees.near(x, z, BEES.clearR).length) continue;
      out.push({ village: v.id, x, z, yaw, tint: H(4) });
      found = true;
    }
  }
  return out;
}

// ---- W4: washing places ----

export const WASH = {
  /** the river point nearest the village, within this many metres of its centre */
  maxFromVillage: 320,
  /** clear of bridges by this much, and the bank this high above the water (m) */
  bridgeClear: 30,
  bankMin: 0.05,
  bankMax: 1.6,
  /** the landing: how far it reaches over the water from the bank's edge, its width (m) */
  reach: 2.6,
  width: 1.5,
  /** the washing line: on the bank behind the landing, this far back, this long */
  lineBack: 4,
  lineLen: 4.2,
  /** candidates along the river to try, nearest first */
  tries: 40,
} as const;

export type WashEnv = Pick<WildEnv, 'rivers' | 'bridges' | 'keep' | 'road' | 'height' | 'lake'> & {
  blocked?(x: number, z: number): boolean;
  villages: readonly { id: string; x: number; z: number; r: number }[];
};

export interface WashPlace {
  village: string;
  river: string;
  /** the bank's edge where the landing starts */
  x: number;
  z: number;
  /** the landing points out over the water this way (atan2(dx, dz)) */
  yaw: number;
  /** the water surface there, and the ground at the bank */
  surface: number;
  bank: number;
  tint: number;
}

/** The washing place of each village with a river near enough (one per village). */
export function washPlaces(env: WashEnv, seed: number): WashPlace[] {
  const out: WashPlace[] = [];
  for (const v of env.villages) {
    // every river sample within reach, nearest first
    const cand: { r: (typeof env.rivers)[number]; i: number; d: number }[] = [];
    for (const r of env.rivers) r.pts.forEach((p, i) => {
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (d <= WASH.maxFromVillage && i > 0 && i < r.pts.length - 1) cand.push({ r, i, d });
    });
    cand.sort((a, b) => a.d - b.d);
    for (const { r, i } of cand.slice(0, WASH.tries)) {
      const p = r.pts[i]!, q0 = r.pts[i - 1]!, q1 = r.pts[i + 1]!;
      const tx = q1.x - q0.x, tz = q1.z - q0.z, tl = Math.hypot(tx, tz) || 1;
      let nx = -tz / tl, nz = tx / tl;
      // the bank on the village's side
      if ((v.x - p.x) * nx + (v.z - p.z) * nz < 0) { nx = -nx; nz = -nz; }
      const half = r.width / 2;
      const bx = p.x + nx * (half + 0.3), bz = p.z + nz * (half + 0.3);
      const bank = env.height(bx, bz) - p.surface;
      if (bank < WASH.bankMin || bank > WASH.bankMax) continue;
      if (env.bridges.some((b) => Math.hypot(b.x - bx, b.z - bz) < WASH.bridgeClear)) continue;
      // the line poles and the landing's foot: off roads, worked ground and every keep circle
      const yaw = Math.atan2(-nx, -nz);
      const back = [[0, -1.5], [WASH.lineLen / 2, -WASH.lineBack], [-WASH.lineLen / 2, -WASH.lineBack], [0, -WASH.lineBack]] as const;
      const pts = back.map(([lx, lz]) => partAt({ x: bx, z: bz, yaw }, lx, lz));
      if (pts.some((q) => env.road(q.x, q.z) || (env.blocked?.(q.x, q.z) ?? false))) continue;
      if ([...pts, { x: bx, z: bz }].some((q) => env.keep.some((k) => Math.hypot(k.x - q.x, k.z - q.z) < k.r + 1))) continue;
      // the line's ground must be dry bank, above the water
      if (pts.some((q) => env.height(q.x, q.z) < p.surface + 0.1)) continue;
      if (out.some((o) => Math.hypot(o.x - bx, o.z - bz) < 40)) continue;
      out.push({ village: v.id, river: r.id, x: bx, z: bz, yaw, surface: p.surface, bank: env.height(bx, bz), tint: hash01(seed, strHash(v.id), 77) });
      break;
    }
  }
  return out;
}

// ---- W5: the fishers' shore ----

export const FISH = {
  /** villages whose centre is within this far of the lake's shoreline get one */
  maxFromShore: 260,
  /** the site stands this far inland from the waterline */
  inland: 5.5,
  /** the parts, along the shore (x) and inland (z, + = away from the water) */
  boat: { x: 0, z: 0 },
  nets: { x: 6.5, z: 1.5 },
  fish: { x: -6, z: 1.8 },
  /** how far round the shore from the village's direction to look (radians) and in how many steps */
  arc: 0.5,
  steps: 21,
  maxSlope: 10,
} as const;

export interface FishShore {
  village: string;
  x: number;
  z: number;
  /** the site's frame: +z points inland, away from the water (the parts' layout above) */
  yaw: number;
  level: number;
  tint: number;
}

/** W5: the fishers' shore of each village near enough the lake (on the shore facing the village). */
export function fishShores(env: WashEnv, seed: number, avoid: readonly { x: number; z: number; r?: number }[] = []): FishShore[] {
  const out: FishShore[] = [];
  const L = env.lake;
  if (!L) return out;
  for (const v of env.villages) {
    const a0 = Math.atan2(v.z - L.z, v.x - L.x);
    const r0 = L.bank(a0);
    if (r0 === null || Math.hypot(v.x - L.x, v.z - L.z) - r0 > FISH.maxFromShore) continue;
    for (let k = 0; k < FISH.steps; k++) {
      // nearest the village's direction first: 0, +1, −1, +2, −2 …
      const step = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const a = a0 + (step * FISH.arc) / ((FISH.steps - 1) / 2);
      const r = L.bank(a);
      if (r === null) continue;
      const dx = Math.cos(a), dz = Math.sin(a);
      const x = L.x + dx * (r + FISH.inland), z = L.z + dz * (r + FISH.inland);
      const yaw = Math.atan2(dx, dz);
      const site = { x, z, yaw };
      const parts = [FISH.boat, FISH.nets, FISH.fish, { x: 2.4, z: 0 }, { x: -2.4, z: 0 }].map((p) => partAt(site, p.x, p.z));
      if (parts.some((p) => env.height(p.x, p.z) < L.level + 0.25 || env.road(p.x, p.z) || (env.blocked?.(p.x, p.z) ?? false))) continue;
      if (parts.some((p) => env.keep.some((kk) => Math.hypot(kk.x - p.x, kk.z - p.z) < kk.r + 1.5))) continue;
      if (parts.some((p) => env.villages.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < w.r + 4))) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 0) + 14)) continue;
      const gy = parts.map((p) => env.height(p.x, p.z));
      if (Math.max(...gy) - Math.min(...gy) > Math.tan((FISH.maxSlope * Math.PI) / 180) * 13) continue;
      out.push({ village: v.id, x, z, yaw, level: L.level, tint: hash01(seed, strHash(v.id), 91) });
      break;
    }
  }
  return out;
}
