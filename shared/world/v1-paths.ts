/**
 * WORLD W106 V1-FOOTPATHS — the pure part (W107: in shared, the v1 wayfarers walk these paths). The family's v1 world has no roads: trodden earth
 * footpaths now run from the camp to every village, from the camp down to the lake shore, and from each village to its
 * nearest neighbour. Routed by the shared pathfinder (shared/world/path.ts: round water and steep ground), then given a
 * gentle meander (people do not walk ruler-straight; it fades out at both ends), smoothed (Chaikin), and sampled every
 * SAMPLE_M; a sample that would fall in the water keeps the straight route. Deterministic per seed. Visual only.
 */
import type { HeightContext } from '../terrain.ts';
import { hash01 } from './geom.ts';
import { findPath } from './path.ts';

export const V1_PATHS = {
  /** Ribbon sample spacing (m). */
  sampleM: 2,
  /** Trodden width (m): camp-to-village paths, side paths between villages. */
  width: 1.5,
  sideWidth: 1.15,
  /** Meander: lateral sway amplitude (m) and wavelength (m), faded over this many metres at each end. */
  sway: 2.2,
  waveM: 46,
  fadeM: 18,
  /** Path ends: this far out from the camp fire, and this share of a village radius from its centre. */
  campGapM: 5,
  villageIn: 0.55,
  /** The lake path ends this far outside the shore circle. */
  shoreGapM: 4,
  /** Keep samples this far above the water level (m). */
  aboveWaterM: 0.25,
} as const;

export interface P2 { x: number; z: number }
export interface V1Path { id: string; width: number; pts: P2[]; length: number }
export interface V1Village { id: string; x: number; z: number; r: number }

function chaikin(pts: P2[], rounds: number): P2[] {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    if (p.length < 3) return p;
    const out: P2[] = [p[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!, b = p[i + 1]!;
      out.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    out.push(p[p.length - 1]!);
    p = out;
  }
  return p;
}

/** Re-sample a polyline every `step` metres (ends kept). */
export function resample(pts: readonly P2[], step: number): P2[] {
  const out: P2[] = [{ ...pts[0]! }];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    let s = step - carry;
    while (s <= L) {
      out.push({ x: a.x + ((b.x - a.x) * s) / L, z: a.z + ((b.z - a.z) * s) / L });
      s += step;
    }
    carry = L - (s - step);
  }
  const last = pts[pts.length - 1]!;
  const tail = out[out.length - 1]!;
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > step * 0.3) out.push({ ...last });
  else out[out.length - 1] = { ...last };
  return out;
}

const lengthOf = (p: readonly P2[]): number => p.reduce((s, q, i) => (i ? s + Math.hypot(q.x - p[i - 1]!.x, q.z - p[i - 1]!.z) : 0), 0);

function wet(c: HeightContext, x: number, z: number): boolean {
  return c.heightAt(x, z) < c.waterLevel + V1_PATHS.aboveWaterM;
}

/** One footpath from a to b: routed, swayed, smoothed, sampled. Null when no route. */
/** W134: also the family woods' trails (client: render/world2/v1-woodland.ts) — the same routing, sway and smoothing. */
export function makePath(c: HeightContext, id: string, a: P2, b: P2, width: number, seed: number, k: number): V1Path | null {
  const r = findPath(c, a, b);
  if (!r.ok) return null;
  const straight = resample(r.points, V1_PATHS.sampleM);
  const L = lengthOf(straight);
  const ph = hash01(seed + 101, k) * Math.PI * 2, ph2 = hash01(seed + 7, k + 3) * Math.PI * 2;
  const amp = V1_PATHS.sway * (0.6 + 0.8 * hash01(k, seed + 11));
  const swayed: P2[] = [];
  let s = 0;
  for (let i = 0; i < straight.length; i++) {
    const p = straight[i]!, q = straight[Math.min(i + 1, straight.length - 1)]!, o = straight[Math.max(i - 1, 0)]!;
    if (i) s += Math.hypot(p.x - o.x, p.z - o.z);
    const tx = q.x - o.x, tz = q.z - o.z, tl = Math.hypot(tx, tz) || 1;
    const nx = tz / tl, nz = -tx / tl;
    const fade = Math.min(1, s / V1_PATHS.fadeM, (L - s) / V1_PATHS.fadeM);
    const off = Math.max(0, fade) * amp * (Math.sin((s / V1_PATHS.waveM) * Math.PI * 2 + ph) * 0.75 + Math.sin((s / (V1_PATHS.waveM * 0.43)) * Math.PI * 2 + ph2) * 0.25);
    const sx = p.x + nx * off, sz = p.z + nz * off;
    swayed.push(wet(c, sx, sz) ? p : { x: sx, z: sz });
  }
  const pts = resample(chaikin(swayed, 2), V1_PATHS.sampleM).map((p, i, arr) => (wet(c, p.x, p.z) ? straight[Math.min(straight.length - 1, Math.round((i / Math.max(1, arr.length - 1)) * (straight.length - 1)))]! : p));
  return { id, width, pts, length: lengthOf(pts) };
}

/** Cached by seed + camp + lake + village set (the 3D layer and the puddles share one routing, small LRU). */
const cache = new Map<string, V1Path[]>();

/** The footpaths of a v1 world (cached per height context and village set). */
export function v1Paths(c: HeightContext, seed: number, villages: readonly V1Village[]): V1Path[] {
  const key = `${seed}|${Math.round(c.camp.x)},${Math.round(c.camp.z)}|${Math.round(c.lake.x)},${Math.round(c.lake.z)},${Math.round(c.lakeRadius)}|` + villages.map((v) => `${v.id}:${Math.round(v.x)},${Math.round(v.z)}`).join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const out: V1Path[] = [];
  const camp = c.camp;
  const edgeOf = (from: P2, to: P2, gap: number): P2 => {
    const d = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    return { x: from.x + ((to.x - from.x) / d) * gap, z: from.z + ((to.z - from.z) / d) * gap };
  };
  let k = 0;
  for (const v of villages) {
    const a = edgeOf(camp, v, V1_PATHS.campGapM), b = edgeOf(v, camp, v.r * V1_PATHS.villageIn);
    const p = makePath(c, `camp-${v.id}`, a, b, V1_PATHS.width, seed, k++);
    if (p) out.push(p);
  }
  // down to the lake: to the shore point facing the camp
  const ld = Math.hypot(c.lake.x - camp.x, c.lake.z - camp.z) || 1;
  const shore = { x: c.lake.x - ((c.lake.x - camp.x) / ld) * (c.lakeRadius + V1_PATHS.shoreGapM), z: c.lake.z - ((c.lake.z - camp.z) / ld) * (c.lakeRadius + V1_PATHS.shoreGapM) };
  if (Math.hypot(shore.x - camp.x, shore.z - camp.z) > 25 && !wet(c, shore.x, shore.z)) {
    const p = makePath(c, 'camp-lake', edgeOf(camp, shore, V1_PATHS.campGapM), shore, V1_PATHS.width, seed, k++);
    if (p) out.push(p);
  }
  // each village to its nearest neighbour (once per pair)
  const done = new Set<string>();
  for (const v of villages) {
    let best: V1Village | null = null, bd = Infinity;
    for (const u of villages) {
      if (u === v) continue;
      const d = Math.hypot(u.x - v.x, u.z - v.z);
      if (d < bd) { bd = d; best = u; }
    }
    if (!best) continue;
    const pair = [v.id, best.id].sort().join('~');
    if (done.has(pair)) continue;
    done.add(pair);
    const p = makePath(c, `side-${pair}`, edgeOf(v, best, v.r * V1_PATHS.villageIn), edgeOf(best, v, best.r * V1_PATHS.villageIn), V1_PATHS.sideWidth, seed, k++);
    if (p) out.push(p);
  }
  if (cache.size >= 8) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

/** Distance from (x, z) to the nearest path centre line, and that path's width (Infinity / 0 when none). */
export function nearestPath(paths: readonly V1Path[], x: number, z: number): { d: number; width: number } {
  let d = Infinity, width = 0;
  for (const p of paths) {
    const pts = p.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / L2));
      const dd = Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t));
      if (dd < d) { d = dd; width = p.width; }
    }
  }
  return { d, width };
}
