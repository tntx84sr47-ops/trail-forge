/**
 * GFX-PONDS — pure placement (no three.js) for the still water of the v2 Moontrail worlds (the lake and the rivers
 * are WORLD's; no terrain is changed). P1 a village pond by each village: on level low ground a short walk out, still
 * water over a dark muddy margin, a ring of reeds and rushes broken by a trodden gap toward the village (where the
 * cattle and the geese come down), lily pads, a few ducks. P2 a dew pond by each shieling on the high pasture: a
 * small round clay-lined pond with a stone rim, sheep tracks to it. The water lies flat at a level just above the
 * highest ground under it; the margin slopes from that level down to the real ground, so on gentle ground it reads
 * as a pond in a shallow dish. Deterministic per world (seed, village / shieling); decorative only, nothing saved.
 *
 * Frame of a pond (partAt from woodcraft-model): the origin is its middle, +z points to the gap (the village, or the
 * shieling's door).
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';
import { inMeadow } from './haymaking-model.ts';
import type { Field } from './fields-model.ts';

export type PondKind = 'village' | 'stock';

export const POND = {
  /** A village pond lies in a natural hollow: found by walking downhill from a start dMin..dMax from the village's
   * edge; its water fills the hollow up to the lowest point of the rim (the spill), radius rMin..rMax (m) along each
   * of `rays` directions, at least `depth` deep in the middle. */
  village: { dMin: 16, dMax: 150, r: [3.4, 11] as readonly [number, number], depth: 0.12, rim: 14, tries: 140, salt: 6271, step: 2.5 },
  /** A stock pond on the high pasture by a shieling: dug into the slope, its water held on the downhill side by an
   * earth dam (crest `crest` m over the water, at most `maxDam` m over the ground); the uphill side is the cut bank. */
  stock: { dMin: 14, dMax: 150, r: [3.2, 5] as readonly [number, number], crest: 0.3, maxDam: 1.9, tries: 260, salt: 6277 },
  rays: 24,
  /** The muddy margin's width (m) round the water, and how far the bank is trodden at the gap. */
  margin: 1.6,
  /** The level above the highest ground under the water (m). */
  above: 0.05,
  /** No standing tree within the pond + this (m); the camp, the keep circles. */
  treeClear: 3,
  campClear: 60,
  /** The shore's lobes: radius × (1 + Σ a·sin(k·θ + φ)). */
  lobes: [[2, 0.08], [3, 0.07], [5, 0.04]] as readonly (readonly [number, number])[],
  /** Ducks on a village pond, lily pads, reed clumps round the shore (not in the gap). */
  ducks: [2, 4] as readonly [number, number],
  pads: [6, 12] as readonly [number, number],
  reedStep: 1.15,
  gapHalf: 0.5,
  reach: { low: 0, medium: 200, high: 300, ultra: 400 } as Readonly<Record<string, number>>,
} as const;

export const pondsOn = (search: string): boolean => new URLSearchParams(search).get('ponds') !== '0';

export interface Pond {
  kind: PondKind;
  /** village id or shieling's village id */
  owner: string;
  x: number; z: number; yaw: number;
  /** mean radius of the water (m), the water's level (m) */
  r: number; level: number;
  /** the shore's radius (m) along POND.rays directions in the frame (ray i at θ = i/rays·2π, 0 = +z) */
  radii: number[];
  /** a stock pond's dam: its crest's height over the ground (m) along each ray, 0 where the cut bank holds the water */
  dam: number[];
  /** phases of the shore's lobes */
  phase: number[];
  tint: number;
}

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The water's radius at angle θ (rad, in the pond's frame, 0 = +z). */
export function shoreR(p: Pick<Pond, 'radii'>, theta: number): number {
  const n = p.radii.length, u = ((((theta / (Math.PI * 2)) % 1) + 1) % 1) * n, i = Math.floor(u) % n, f = u - Math.floor(u);
  return p.radii[i]! * (1 - f) + p.radii[(i + 1) % n]! * f;
}

/**
 * A hollow's pond at (x, z) (the hollow's floor): along each ray the rim is the highest ground out to `rim` m; the
 * spill is the lowest rim; the water stands just under it, and reaches along each ray to where the ground rises
 * above it. Null when the hollow is too shallow, too small, too big or spills over the edge of the search.
 */
export function hollowPond(env: WoodEnv, x: number, z: number, yaw: number, rr: readonly [number, number] = POND.village.r): { level: number; radii: number[] } | null {
  const V = POND.village, y0 = env.height(x, z);
  let spill = Infinity;
  for (let i = 0; i < POND.rays; i++) {
    const t = (i / POND.rays) * Math.PI * 2 + yaw;
    let top = -Infinity;
    for (let d = 1; d <= V.rim; d += 1) top = Math.max(top, env.height(x + Math.sin(t) * d, z + Math.cos(t) * d));
    spill = Math.min(spill, top);
  }
  const level = spill - 0.04;
  if (level - y0 < V.depth) return null;
  const radii: number[] = [];
  for (let i = 0; i < POND.rays; i++) {
    const t = (i / POND.rays) * Math.PI * 2 + yaw;
    let r: number = V.rim;
    for (let d = 0.5; d <= V.rim; d += 0.5) {
      if (env.height(x + Math.sin(t) * d, z + Math.cos(t) * d) >= level) { r = d; break; }
      if (!env.ok(x + Math.sin(t) * d, z + Math.cos(t) * d)) return null;
    }
    radii.push(r);
  }
  const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
  if (mean < rr[0] || mean > rr[1] || Math.max(...radii) >= V.rim - 0.5) return null;
  return { level, radii };
}

interface Around { x: number; z: number; r?: number }

function clear(env: WoodEnv, x: number, z: number, R: number, trees: TreeIndex | undefined, avoid: readonly Around[], fields: readonly Field[],
  meadows: readonly { x: number; z: number; yaw: number; len: number; wid: number }[], taken: readonly Pond[]): boolean {
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < POND.campClear + R) return false;
  if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + R)) return false;
  if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + R * 0.5)) return false;
  if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + R)) return false;
  if (taken.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + R + 8)) return false;
  // fields and hay meadows: their rectangles kept clear of the whole pond
  const inRect = (m: { x: number; z: number; yaw: number; len: number; wid: number }) => [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]].some(([dx, dz]) => inMeadow(m, x + dx!, z + dz!, 1));
  if (fields.some(inRect) || meadows.some(inRect)) return false;
  if (trees && trees.near(x, z, R + POND.treeClear).length) return false;
  return true;
}

/** P1: walks downhill from (x, z) to a hollow's floor (2.5 m strides, 8 directions); null if it leaves good ground. */
function descend(env: WoodEnv, x: number, z: number): { x: number; z: number } | null {
  const S = POND.village.step;
  for (let n = 0; n < 60; n++) {
    let bx = x, bz = z, by = env.height(x, z);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2, px = x + Math.sin(t) * S, pz = z + Math.cos(t) * S, y = env.height(px, pz);
      if (y < by - 0.002) { bx = px; bz = pz; by = y; }
    }
    if (bx === x && bz === z) return { x, z };
    if (!env.ok(bx, bz)) return null;
    x = bx;
    z = bz;
  }
  return null;
}

function placeVillage(env: WoodEnv, v: { id: string; x: number; z: number; r: number }, seed: number, trees: TreeIndex | undefined, avoid: readonly Around[],
  fields: readonly Field[], meadows: readonly { x: number; z: number; yaw: number; len: number; wid: number }[], taken: readonly Pond[]): Pond | null {
  const C = POND.village, hs = strHash(v.id);
  const seen = new Set<string>();
  for (let t = 0; t < C.tries; t++) {
    const H = (k: number) => hash01(seed, C.salt + k, hs, t);
    const a = H(0) * Math.PI * 2, d = v.r + C.dMin + (C.dMax - C.dMin) * H(1);
    const f = descend(env, v.x + Math.sin(a) * d, v.z + Math.cos(a) * d);
    if (!f) continue;
    const key = `${Math.round(f.x / 3)},${Math.round(f.z / 3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const dv = Math.hypot(f.x - v.x, f.z - v.z) - v.r;
    if (dv < C.dMin || dv > C.dMax + 40) continue;
    const yaw = Math.atan2(v.x - f.x, v.z - f.z);
    const h = hollowPond(env, f.x, f.z, yaw);
    if (!h) continue;
    const r = h.radii.reduce((s2, q) => s2 + q, 0) / h.radii.length;
    if (!clear(env, f.x, f.z, Math.max(...h.radii) + POND.margin, trees, avoid, fields, meadows, taken)) continue;
    return { kind: 'village', owner: v.id, x: f.x, z: f.z, yaw, r, level: h.level, radii: h.radii, dam: h.radii.map(() => 0), phase: [], tint: H(20) };
  }
  return null;
}

/** P2: a stock pond dug at (x, z): its level, shore radii (cut short where the bank rises above the water) and dam. */
export function stockPond(env: WoodEnv, x: number, z: number, yaw: number, r: number): { level: number; radii: number[]; dam: number[] } | null {
  const C = POND.stock, level = env.height(x, z) + 0.08;
  const radii: number[] = [], dam: number[] = [];
  for (let i = 0; i < POND.rays; i++) {
    const t = (i / POND.rays) * Math.PI * 2 + yaw;
    let ri = r;
    for (let d = 0.5; d < r; d += 0.5) if (env.height(x + Math.sin(t) * d, z + Math.cos(t) * d) >= level) { ri = d; break; }
    if (ri < r * 0.35) return null; // the cut would eat the pond: too steep
    const gy = env.height(x + Math.sin(t) * (ri + 0.9), z + Math.cos(t) * (ri + 0.9));
    const h = gy < level + C.crest ? level + C.crest - gy : 0;
    if (h > C.maxDam) return null;
    if (!env.ok(x + Math.sin(t) * ri, z + Math.cos(t) * ri)) return null;
    radii.push(ri);
    dam.push(h);
  }
  return { level, radii, dam };
}

function placeStock(env: WoodEnv, s: { village: string; x: number; z: number }, seed: number, trees: TreeIndex | undefined, avoid: readonly Around[],
  fields: readonly Field[], meadows: readonly { x: number; z: number; yaw: number; len: number; wid: number }[], taken: readonly Pond[]): Pond | null {
  const C = POND.stock, owner = `${s.village}:stock`, hs = strHash(owner);
  for (let t = 0; t < C.tries; t++) {
    const H = (k: number) => hash01(seed, C.salt + k, hs, t);
    const a = H(0) * Math.PI * 2, d = C.dMin + (C.dMax - C.dMin) * H(1);
    const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d;
    const r = C.r[0] + (C.r[1] - C.r[0]) * H(2);
    if (!clear(env, x, z, r + 2.5, trees, avoid, fields, meadows, taken)) continue;
    const yaw = Math.atan2(s.x - x, s.z - z);
    const p = stockPond(env, x, z, yaw, r);
    if (!p) continue;
    return { kind: 'stock', owner, x, z, yaw, r: p.radii.reduce((q, w) => q + w, 0) / p.radii.length, level: p.level, radii: p.radii, dam: p.dam, phase: [], tint: H(20) };
  }
  return null;
}

/**
 * P1–P2: the ponds of a world. One village pond per village (low, a short walk out, the gap toward the village), one
 * dew pond per shieling (on its pasture, the gap toward the hut); each clear of `avoid` (the other LIVEOPS sites),
 * the fields and hay meadows, the camp, the keep circles, standing trees and each other.
 */
export function ponds(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly Around[] = [], fields: readonly Field[] = [],
  meadowList: readonly { x: number; z: number; yaw: number; len: number; wid: number }[] = [], shielingList: readonly { village: string; x: number; z: number }[] = []): Pond[] {
  const out: Pond[] = [];
  for (const v of env.villages) {
    const p = placeVillage(env, v, seed, trees, avoid, fields, meadowList, out);
    if (p) out.push(p);
  }
  for (const s of shielingList) {
    const p = placeStock(env, s, seed, trees, avoid.filter((o) => Math.hypot(o.x - s.x, o.z - s.z) > 1), fields, meadowList, out);
    if (p) out.push(p);
  }
  return out;
}

/** P1: the ducks on a village pond (in its frame: x, z, heading), keeping off the shore. */
export function ducksOf(p: Pond, seed: number): { x: number; z: number; yaw: number }[] {
  if (p.kind !== 'village') return [];
  const n = POND.ducks[0] + Math.floor(hash01(seed, 6301, strHash(p.owner), 0) * (POND.ducks[1] - POND.ducks[0] + 1));
  const out: { x: number; z: number; yaw: number }[] = [];
  for (let i = 0; i < n; i++) {
    const H = (k: number) => hash01(seed, 6303 + k, strHash(p.owner), i);
    const t = H(0) * Math.PI * 2, f = 0.2 + 0.45 * H(1);
    out.push({ x: Math.sin(t) * shoreR(p, t) * f, z: Math.cos(t) * shoreR(p, t) * f, yaw: H(2) * Math.PI * 2 });
  }
  return out;
}

/** P1: lily pads (frame x, z, radius) in the shallows near the shore, away from the gap. */
export function padsOf(p: Pond, seed: number): { x: number; z: number; r: number }[] {
  if (p.kind !== 'village') return [];
  const n = POND.pads[0] + Math.floor(hash01(seed, 6311, strHash(p.owner), 0) * (POND.pads[1] - POND.pads[0] + 1));
  const out: { x: number; z: number; r: number }[] = [];
  const cluster = hash01(seed, 6312, strHash(p.owner), 0) * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const H = (k: number) => hash01(seed, 6313 + k, strHash(p.owner), i);
    const t = cluster + (H(0) - 0.5) * 1.8;
    if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < POND.gapHalf + 0.2) continue;
    const f = 0.62 + 0.28 * H(1);
    out.push({ x: Math.sin(t) * shoreR(p, t) * f, z: Math.cos(t) * shoreR(p, t) * f, r: 0.4 + 0.25 * H(2) });
  }
  return out;
}

/** The reed clumps round the shore (frame x, z, height, kind 0 reed / 1 rush), the gap toward +z left open. */
export function reedsOf(p: Pond, seed: number): { x: number; z: number; h: number; kind: number }[] {
  const out: { x: number; z: number; h: number; kind: number }[] = [];
  const C = 2 * Math.PI * p.r, n = Math.floor(C / POND.reedStep);
  for (let i = 0; i < n; i++) {
    const H = (k: number) => hash01(seed, 6331 + k, strHash(p.owner), i);
    const t = (i / n) * Math.PI * 2 + (H(0) - 0.5) * 0.15;
    if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < POND.gapHalf) continue;
    if (H(1) < (p.kind === 'stock' ? 0.6 : 0.2)) continue; // gaps between clumps; a dew pond is mostly bare
    const f = 0.9 + 0.22 * H(2);
    out.push({ x: Math.sin(t) * shoreR(p, t) * f, z: Math.cos(t) * shoreR(p, t) * f, h: (p.kind === 'stock' ? 0.6 : 1.3) + 0.9 * H(3) * (p.kind === 'stock' ? 0.4 : 1), kind: H(4) < 0.35 ? 1 : 0 });
  }
  return out;
}

/** A point of the pond's frame in the world. */
export const pondAt = (p: Pond, lx: number, lz: number): { x: number; z: number } => partAt(p, lx, lz);
