/**
 * GFX-BEACONS — pure placement (no three.js) for the hill beacons of the v2 Moontrail villages. Before roads and
 * riders, a village warned its neighbours (and called its people home from the hills) with a fire on the nearest high
 * point that could be seen from far away: a round dry-stone platform on the hilltop, a tall pole carrying an iron
 * fire basket, a stack of dry firewood kept under a turf cover beside it and a little shelter for the watchman. B1: one
 * beacon per village on the highest knoll within BEACON.dMax of it (a true local top, below the snow, gentle at the
 * crown, good ground, clear of the camp, the keep circles and the other sites), neighbouring villages sharing a hill.
 * B2: lit at night (some of them, by night and world), the fire in the basket and a glow seen across the valley.
 * Deterministic per world (seed, village id); decorative only: no collision, nothing saved.
 *
 * Frame of a beacon (partAt from woodcraft-model): the origin is the platform's middle, +z points toward its village.
 */
import type { TreeIndex } from './windthrow-model.ts';
import { hash01 } from './woodfloor-model.ts';
import { partAt, type WoodEnv } from './woodcraft-model.ts';

export const BEACON = {
  /** Search ring round each village (m from its edge). */
  dMin: 90,
  dMax: 560,
  /** Hilltops tried per village (highest first). */
  tries: 40,
  salt: 4421,
  /** Below the snow (GFX-SNOWLINE starts at 132). */
  maxY: 128,
  /** At least this much higher than the village (m). */
  above: 14,
  /** A top or a brow: higher than every ground point round it at these radii (m), by at least `rise` at the outer ring
   *  (a brow at the ring's edge, where the hill goes on rising beyond, counts only if it is a top within the ring). */
  rings: [10, 22] as readonly number[],
  rise: 1.2,
  /** Half the arc (rad) toward the village over which the ground must fall away. */
  view: 1.1,
  /** Gentle crown: at most this relief (m) under the platform and the shelter. */
  crown: 1.6,
  /** No standing tree within this (m) of the platform: the fire must be seen. */
  clearR: 7,
  campClear: 120,
  /** Two beacons at least this far apart (m): neighbouring villages share a hilltop. */
  gap: 220,
  /** The platform's radius and height, the pole's height (to the basket), m. */
  platform: { r: 2.3, h: 0.9 },
  pole: 5.2,
  /** The woodpile and the shelter in the frame. */
  wood: { x: 3.6, z: 0.6 },
  shelter: { x: -4.2, z: 1.8 },
  /** Share of the beacons lit on a given night. */
  lit: 0.6,
  /** Drawn within this distance (m); the lit fire's glow within `glowReach`. */
  reach: { low: 0, medium: 260, high: 380, ultra: 520 } as Readonly<Record<string, number>>,
  glowReach: { low: 0, medium: 700, high: 1100, ultra: 1500 } as Readonly<Record<string, number>>,
} as const;

export const beaconsOn = (search: string): boolean => new URLSearchParams(search).get('beacons') !== '0';

export interface Beacon { village: string; x: number; z: number; yaw: number; y: number; tint: number }

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The ground points the site must hold, in its frame: the platform's ring, the woodpile, the shelter. */
export const BEACON_PARTS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    out.push([Math.sin(t) * BEACON.platform.r, Math.cos(t) * BEACON.platform.r]);
  }
  out.push([BEACON.wood.x, BEACON.wood.z], [BEACON.shelter.x, BEACON.shelter.z]);
  return out;
})();

/**
 * Is (x, z) a top or a brow seen from its village (`yaw`: toward it)? The ground falls away from it on the village's
 * side — every point within ±BEACON.view of that direction at the ring radii is lower, by `rise` at the outer ring —
 * behind it the hill may go on rising (a brow on the hill's shoulder, as most real beacons stand: seen from home).
 */
export function isTop(env: WoodEnv, x: number, z: number, yaw: number): boolean {
  const y0 = env.height(x, z);
  for (const [k, r] of BEACON.rings.entries()) {
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2, y = env.height(x + Math.sin(t) * r, z + Math.cos(t) * r);
      let d = Math.abs(t - yaw) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d <= BEACON.view) {
        if (y > y0 - (k === BEACON.rings.length - 1 ? BEACON.rise : 0.05)) return false;
      }
    }
  }
  return true;
}

/** Climb from (x, z) to the hilltop above it: steepest ascent in 14 m strides (over the small bumps), then 4 m, then 1.5 m. */
function climb(env: WoodEnv, x: number, z: number, inside: (x: number, z: number) => boolean): { x: number; z: number } {
  let cx = x, cz = z;
  for (const step of [14, 4, 1.5]) {
    for (let n = 0; n < 80; n++) {
      let best = env.height(cx, cz), bx = cx, bz = cz;
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2, px = cx + Math.sin(t) * step, pz = cz + Math.cos(t) * step, y = env.height(px, pz);
        if (y > best + 0.01 && inside(px, pz)) { best = y; bx = px; bz = pz; }
      }
      if (bx === cx && bz === cz) break;
      cx = bx;
      cz = bz;
    }
  }
  return { x: cx, z: cz };
}

/**
 * B1: the beacons. From the ring's high ground, highest first, climb to its hilltop; take the first good top (a true
 * top below BEACON.maxY, gentle crown, good ground, no tree near, clear of the camp, keep circles, `avoid` and the
 * other beacons).
 */
export function beacons(env: WoodEnv, seed: number, trees?: TreeIndex, avoid: readonly { x: number; z: number; r?: number }[] = []): Beacon[] {
  const out: Beacon[] = [];
  for (const v of env.villages) {
    const vh = strHash(v.id) ^ BEACON.salt, vy = env.height(v.x, v.z);
    // the high ground of the ring, highest first (a 24 m grid, a hashed jitter per cell)
    const cand: { x: number; z: number; y: number }[] = [];
    const R = v.r + BEACON.dMax, G = 24;
    for (let gx = -R; gx <= R; gx += G) for (let gz = -R; gz <= R; gz += G) {
      const j = hash01(seed, vh, Math.round(gx), Math.round(gz));
      const x = v.x + gx + (j - 0.5) * G * 0.6, z = v.z + gz + (hash01(seed, vh, Math.round(gz), Math.round(gx)) - 0.5) * G * 0.6;
      const d = Math.hypot(x - v.x, z - v.z);
      if (d < v.r + BEACON.dMin || d > R) continue;
      const y = env.height(x, z);
      if (y >= vy + BEACON.above && y <= BEACON.maxY + 6) cand.push({ x, z, y });
    }
    cand.sort((p, q) => q.y - p.y);
    const seen: { x: number; z: number }[] = [];
    let tried = 0;
    for (const c of cand) {
      if (tried >= BEACON.tries) break;
      const { x, z } = climb(env, c.x, c.z, (px, pz) => Math.hypot(px - v.x, pz - v.z) <= R && env.height(px, pz) <= BEACON.maxY);
      if (seen.some((s) => Math.hypot(s.x - x, s.z - z) < 10)) continue;
      seen.push({ x, z });
      tried++;
      const dv = Math.hypot(x - v.x, z - v.z);
      if (dv < v.r + BEACON.dMin || dv > v.r + BEACON.dMax) continue;
      const y = env.height(x, z);
      if (y > BEACON.maxY || y < vy + BEACON.above) continue;
      if (Math.hypot(x - env.camp.x, z - env.camp.z) < BEACON.campClear) continue;
      if ((env.keep ?? []).some((k) => Math.hypot(k.x - x, k.z - z) < k.r + 6)) continue;
      if (env.villages.some((w) => Math.hypot(w.x - x, w.z - z) < w.r + BEACON.dMin - 10)) continue;
      if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r ?? 8) + 8)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < BEACON.gap)) continue;
      const yaw = Math.atan2(v.x - x, v.z - z);
      if (!isTop(env, x, z, yaw)) continue;
      let lo = Infinity, hi = -Infinity, ok = true;
      for (const [lx, lz] of BEACON_PARTS) {
        const p = partAt({ x, z, yaw }, lx, lz);
        if (!env.ok(p.x, p.z)) { ok = false; break; }
        const yy = env.height(p.x, p.z);
        lo = Math.min(lo, yy);
        hi = Math.max(hi, yy);
      }
      if (!ok || hi - lo > BEACON.crown) continue;
      if (trees && trees.near(x, z, BEACON.clearR).length) continue;
      out.push({ village: v.id, x, z, yaw, y, tint: hash01(seed, vh, 5, 9) });
      break;
    }
  }
  return out;
}

/** B2: is this beacon lit tonight? `night` counts the nights of the world (a different set each night). */
export function beaconLit(b: Beacon, night: number): boolean {
  return hash01(Math.round(b.x), Math.round(b.z), night, 17) < BEACON.lit;
}
