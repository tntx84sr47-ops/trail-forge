/**
 * GFX-SHIELINGS — pure placement (no three.js) for the high summer pastures of the v2 Moontrail worlds. In summer the
 * villages drove their cattle and sheep up to the hill grazing and lived there in shielings: small dry-stone huts with
 * turf roofs on a gentle shelf of open ground high above home, a little stone pen beside for the milking and the
 * young stock, a stack of peats by the door for the fire. S1: one shieling per village, up the hill a long walk out
 * (SHIELING.dMin..dMax from the village's edge, at least SHIELING.above m higher, below the snow), on gentle, even,
 * good ground clear of trees, the camp, the keep circles and the other sites; the door looks down the slope.
 * Deterministic per world (seed, village id); decorative only: no collision, nothing saved.
 *
 * Frame of a shieling (partAt from woodcraft-model): the origin is the hut's middle, +z points down the slope (the
 * door's side), x runs along the hut's length.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';

export const SHIELING = {
  /** Distance from the village's edge (m). */
  dMin: 120,
  dMax: 820,
  /** Height band (m): up the hill, below the snow line (GFX-SNOWLINE starts at 132). */
  minY: 60,
  maxY: 126,
  /** At least this much higher than its village (m). */
  above: 10,
  tries: 220,
  salt: 3307,
  /** Ground: slope at most this (deg) round the site, and at most this relief (m) under the hut and pen. */
  maxSlope: 14,
  relief: 1.4,
  /** Open ground: wood density at most this (a second, looser pass takes a clearing). */
  maxDensity: 0.35,
  looseDensity: 0.75,
  /** No standing tree within this of the hut or the pen (m). */
  clearR: 6,
  campClear: 120,
  /** Two shielings at least this far apart (m): neighbouring villages share a hill. */
  gap: 130,
  /** The hut (m): length along x, depth along z, the wall's height at the eaves, the ridge's height. */
  hut: { w: 4.6, d: 3.4, wall: 1.5, ridge: 2.7 },
  /** The pen beside the hut: its middle in the frame and its radius to the wall's middle (m). */
  pen: { x: 6.4, z: -0.4, r: 3.3, gap: 1.6 },
  /** The peat stack by the door. */
  peat: { x: 1.5, z: 2.45 },
  /** Drawn within this distance of the camera per quality (m): huts on open hillsides read from far away. */
  reach: { low: 0, medium: 200, high: 290, ultra: 380 } as Readonly<Record<string, number>>,
} as const;

export const shielingsOn = (search: string): boolean => new URLSearchParams(search).get('shielings') !== '0';

export interface Shieling { village: string; x: number; z: number; yaw: number; y: number; tint: number }

/** The ground points a site must hold: the hut's corners and middle, the pen's ring, the peat stack. */
export const SITE_PARTS: readonly (readonly [number, number])[] = (() => {
  const { w, d } = SHIELING.hut, P = SHIELING.pen;
  const out: [number, number][] = [[0, 0], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [SHIELING.peat.x, SHIELING.peat.z], [P.x, P.z]];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    out.push([P.x + Math.sin(t) * P.r, P.z + Math.cos(t) * P.r]);
  }
  return out;
})();

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Is (x, z) a good shieling site for a village at height vy? Returns the frame's yaw (+z down the slope) or null.
 */
export function shielingYaw(env: WoodEnv, x: number, z: number, vy: number, density: number): number | null {
  const y0 = env.height(x, z);
  if (!(y0 >= Math.max(SHIELING.minY, vy + SHIELING.above) && y0 <= SHIELING.maxY)) return null;
  if (Math.hypot(x - env.camp.x, z - env.camp.z) < SHIELING.campClear) return null;
  if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 12)) return null;
  if (env.villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.r + SHIELING.dMin - 10)) return null;
  if (env.density(x, z) > density) return null;
  const s = 4;
  const gx = env.height(x + s, z) - env.height(x - s, z), gz = env.height(x, z + s) - env.height(x, z - s);
  const g = Math.hypot(gx, gz) / (2 * s);
  if (Math.atan(g) * (180 / Math.PI) > SHIELING.maxSlope) return null;
  // the door looks down the slope; on flat ground, toward the south-east (a fixed, sunny default)
  const yaw = g > 0.005 ? Math.atan2(-gx, -gz) : 0.8;
  const site = { x, z, yaw };
  let lo = Infinity, hi = -Infinity;
  for (const [lx, lz] of SITE_PARTS) {
    const p = partAt(site, lx, lz);
    if (!env.ok(p.x, p.z)) return null;
    const y = env.height(p.x, p.z);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  if (hi - lo > SHIELING.relief + (SHIELING.pen.x + SHIELING.pen.r) * Math.tan((SHIELING.maxSlope * Math.PI) / 180) * 0.5) return null;
  // under the hut itself: even ground
  let hlo = Infinity, hhi = -Infinity;
  for (const [lx, lz] of SITE_PARTS.slice(0, 5)) {
    const p = partAt(site, lx, lz), y = env.height(p.x, p.z);
    hlo = Math.min(hlo, y);
    hhi = Math.max(hhi, y);
  }
  if (hhi - hlo > SHIELING.relief) return null;
  return yaw;
}

/**
 * S1: the shielings, one per village where the hill allows. `trees` (optional): the real standing trees (none on the
 * site); `avoid`: circles to keep clear of (the woodcraft and quarry sites, the fire scars).
 */
export function shielings(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Shieling[] {
  const out: Shieling[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ SHIELING.salt;
    const vy = env.height(v.x, v.z);
    // first open ground, then a clearing in the wood
    for (const density of [SHIELING.maxDensity, SHIELING.looseDensity]) {
      let found = false;
      for (let n = 0; n < SHIELING.tries && !found; n++) {
        const H = (k: number) => hash01(seed, vh, n + (density === SHIELING.maxDensity ? 0 : 5000), k);
        const a = H(0) * Math.PI * 2, d = v.r + SHIELING.dMin + (SHIELING.dMax - SHIELING.dMin) * H(1);
        const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < SHIELING.gap)) continue;
        if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + 12)) continue;
        const yaw = shielingYaw(env, x, z, vy, density);
        if (yaw === null) continue;
        if (trees) {
          const site = { x, z, yaw };
          const pen = partAt(site, SHIELING.pen.x, SHIELING.pen.z);
          if (trees.near(x, z, SHIELING.clearR).length || trees.near(pen.x, pen.z, SHIELING.pen.r + 2).length) continue;
        }
        out.push({ village: v.id, x, z, yaw, y: env.height(x, z), tint: H(5) });
        found = true;
      }
      if (found) break;
    }
  }
  return out;
}

/** The pen's wall pieces (2 m each, like GFX-QUARRY's walls): round its ring, its gap toward the hut's door side. */
export function penPieces(s: Shieling, piece = 2): { x: number; z: number; yaw: number; s: number }[] {
  const P = SHIELING.pen, C = 2 * Math.PI * P.r, n = Math.round(C / piece), step = (2 * Math.PI) / n;
  const out: { x: number; z: number; yaw: number; s: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * step;
    // the gap faces +z (down the slope, the same way as the door)
    const arc = Math.min(t, 2 * Math.PI - t) * P.r;
    if (arc < P.gap / 2 + piece * 0.4) continue;
    const p = partAt(s, P.x + Math.sin(t) * P.r, P.z + Math.cos(t) * P.r);
    const a = partAt(s, P.x + Math.sin(t - 0.1) * P.r, P.z + Math.cos(t - 0.1) * P.r), b = partAt(s, P.x + Math.sin(t + 0.1) * P.r, P.z + Math.cos(t + 0.1) * P.r);
    out.push({ x: p.x, z: p.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), s: ((step * P.r) / piece) * 1.02 });
  }
  return out;
}
