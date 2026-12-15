/**
 * GFX-WOODCRAFT — pure placement (no three.js) for the people's work in the v2 Moontrail woods. Villages burn
 * charcoal for their smiths: in a clearing of the wood a short walk out of each village stands a charcoal hearth — the
 * earth-covered kiln (a turf dome over a stack of billets, smoking while it chars), a flat black hearth ring round
 * it, a cordwood stack waiting for the next burn and the charcoal burner's bark hut. W1: the working hearths, one or
 * two per village. Placed in an opening of the real trees (the renderer passes windthrow-model's TreeIndex of the
 * standing trees: no tree inside the site, the wood round it). Deterministic per world (seed, village id); decorative
 * only: no collision, nothing saved.
 */
import type { TreeIndex } from './windthrow-model.ts';

export interface WoodEnv {
  height(x: number, z: number): number;
  ok(x: number, z: number): boolean;
  density(x: number, z: number): number;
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

/** Is the spot good for a hearth (all its parts on good flat ground, clear of every keep circle and the camp)? */
export function siteOk(env: WoodEnv, x: number, z: number, yaw: number): boolean {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < WOOD.campClear) return false;
  if (env.density(x, z) < WOOD.minDensity) return false;
  if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + WOOD.siteR)) return false;
  if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + WOOD.dMin - 5)) return false;
  const h = { x, z, yaw };
  for (const [lx, lz] of [[0, 0], [LAYOUT.stack.x, LAYOUT.stack.z], [LAYOUT.hut.x, LAYOUT.hut.z], [0, LAYOUT.hearthR], [0, -LAYOUT.hearthR]] as const) {
    const p = partAt(h, lx, lz);
    if (!env.ok(p.x, p.z) || slopeDeg(env, p.x, p.z) > WOOD.maxSlope) return false;
  }
  return true;
}

/** The hearths of every village. `trees` (optional): the real standing trees (a hearth sits in a clearing of a wood). */
export function hearths(env: WoodEnv, seed: number, trees?: TreeIndex): Hearth[] {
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
      if (!siteOk(env, x, z, yaw)) continue;
      if (trees && (trees.near(x, z, WOOD.siteR).length > WOOD.clearTrees || trees.near(x, z, WOOD.woodR).length < WOOD.woodTrees)) continue;
      out.push({ village: v.id, x, z, yaw, burning: H(3) < WOOD.burning, tint: H(4) });
      got++;
    }
  }
  return out;
}
