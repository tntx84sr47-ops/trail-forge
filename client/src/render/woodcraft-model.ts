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
