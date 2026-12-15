/**
 * WORLD W103 RAIN-PUDDLES — the pure part (no three, root-testable). Where rain water collects on the v2 roads and
 * trails: the low, flat spots of the road surface (a dip against its surroundings, little slope along the road), mostly
 * in the wheel ruts either side of the centre, more on earth and gravel than on stone; never on bridges, boardwalks,
 * steps or in a river. Deterministic per world (seed): the same puddles every rain. How full they are follows the
 * weather: the ground's wetness rises while it rains (faster in a storm) and falls over minutes after; each puddle has
 * its own threshold, so the deepest hollows fill first and dry last. Numbers are realism proposals.
 */
import type { HeightContext } from '@shared/terrain.ts';
import { hash01 } from '@shared/world/geom.ts';
import { waterAt } from '@shared/world/water.ts';

export const PUDDLE = {
  /** Candidate spots every this many metres along a road. */
  stepM: 7,
  /** Probe distance along the road / across it for the dip and the slope (m). */
  probeAlong: 3,
  probeAcross: 1.2,
  /** A spot must be at least this concave (m, mean of the probes above the spot) ... */
  minDip: -0.005,
  /** ... and no steeper along the road than this (rise per metre). */
  maxSlope: 0.045,
  /** One puddle per this many metres of road at most, by surface (absent = never). */
  perM: { packed_earth: 28, roots: 34, grass: 40, karst: 45, gravel: 45, stone: 80 } as Partial<Record<string, number>>,
  /** Two puddles no closer than this (m). */
  spacingM: 11,
  /** Puddle radius range (m) before the fill scale; ruts make them long along the road. */
  r: [0.5, 1.35] as const,
  stretchRut: [1.4, 2.3] as const,
  /** Ground wetness 0..1: seconds of rain to fill (by weather) and seconds to dry out after. */
  fillS: { rain: 90, storm: 40 } as Record<string, number>,
  dryS: 300,
  /** A puddle shows once the wetness passes its threshold and is full this much wetness later. */
  fillSpan: 0.35,
  /** Water surface above the spot's ground (m), full. */
  depthM: 0.035,
} as const;

export interface PuddleSite {
  x: number;
  z: number;
  /** ground height at the spot */
  y: number;
  /** half axes (m) at full: along the road and across */
  ra: number;
  rc: number;
  /** road direction (yaw of the long axis) */
  yaw: number;
  /** wetness at which it starts to show (deep hollows low) */
  t: number;
}

const cache = new WeakMap<object, PuddleSite[]>();

/** The puddle spots of a v2 world (cached per height context). */
export function puddleSites(c: HeightContext): PuddleSite[] {
  const hit = cache.get(c);
  if (hit) return hit;
  const out: PuddleSite[] = [];
  const w = c.world2;
  if (w) {
    const all: PuddleSite[] = [];
    let ri = 0;
    for (const road of w.roads) {
      ri++;
      const per = PUDDLE.perM[road.surface];
      if (!per || road.length < 20) continue;
      const cands: { s: PuddleSite; score: number }[] = [];
      const pts = road.pts;
      let i = 1;
      for (let s = 8, k = 0; s < road.length - 8; s += PUDDLE.stepM, k++) {
        while (i < pts.length - 1 && pts[i]!.s < s) i++;
        const a = pts[i - 1]!, b = pts[i]!;
        const f = (s - a.s) / Math.max(1e-6, b.s - a.s);
        const cx = a.x + (b.x - a.x) * f, cz = a.z + (b.z - a.z) * f;
        const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const tx = (b.x - a.x) / tl, tz = (b.z - a.z) / tl;
        const nx = tz, nz = -tx;
        const h1 = hash01(ri * 7919 + k, w.seed);
        const h2 = hash01(ri * 104729 + k, (w.seed) + 17);
        // in a wheel rut (either side) most of the time, sometimes the crown dip in the middle
        const lane = h1 < 0.42 ? 0.55 : h1 < 0.84 ? -0.55 : 0;
        const x = cx + nx * road.halfWidth * lane, z = cz + nz * road.halfWidth * lane;
        const y = c.heightAt(x, z);
        const ya = c.heightAt(x + tx * PUDDLE.probeAlong, z + tz * PUDDLE.probeAlong);
        const yb = c.heightAt(x - tx * PUDDLE.probeAlong, z - tz * PUDDLE.probeAlong);
        const yc = c.heightAt(x + nx * PUDDLE.probeAcross, z + nz * PUDDLE.probeAcross);
        const yd = c.heightAt(x - nx * PUDDLE.probeAcross, z - nz * PUDDLE.probeAcross);
        const dip = (ya + yb + yc + yd) / 4 - y;
        const slope = Math.abs(ya - yb) / (2 * PUDDLE.probeAlong);
        if (dip < PUDDLE.minDip || slope > PUDDLE.maxSlope) continue;
        if (waterAt(c, x, z, 1.3).kind !== 'dry') continue;
        const r = PUDDLE.r[0] + (PUDDLE.r[1] - PUDDLE.r[0]) * h2;
        const stretch = lane ? PUDDLE.stretchRut[0] + (PUDDLE.stretchRut[1] - PUDDLE.stretchRut[0]) * hash01(k + 3, ri) : 1.15;
        const score = dip * 40 - slope * 6 + h2 * 0.15;
        // deep, flat hollows fill first (low threshold); shallow ones need a proper soaking
        const t = Math.max(0.02, Math.min(0.6, 0.32 - dip * 12 + slope * 3 + (hash01(k, ri + 5) - 0.5) * 0.2));
        cands.push({ s: { x, z, y, ra: r * Math.sqrt(stretch), rc: r / Math.sqrt(stretch), yaw: Math.atan2(tx, tz), t }, score });
      }
      cands.sort((p, q) => q.score - p.score);
      const want = Math.max(1, Math.floor(road.length / per));
      let took = 0;
      for (const cd of cands) {
        if (took >= want) break;
        if (all.some((q) => Math.abs(q.x - cd.s.x) < PUDDLE.spacingM && Math.hypot(q.x - cd.s.x, q.z - cd.s.z) < PUDDLE.spacingM)) continue;
        all.push(cd.s);
        took++;
      }
    }
    out.push(...all);
  }
  cache.set(c, out);
  return out;
}

/** Ground wetness after dt seconds of this weather (0 dry .. 1 soaked). */
export function wetnessStep(wet: number, weather: string | undefined, dt: number): number {
  const fill = weather ? PUDDLE.fillS[weather] : undefined;
  const v = fill ? wet + dt / fill : wet - dt / PUDDLE.dryS;
  return Math.max(0, Math.min(1, v));
}

/** How full a puddle is (0..1) at this wetness. */
export const puddleFill = (t: number, wet: number): number => Math.max(0, Math.min(1, (wet - t) / PUDDLE.fillSpan));

/** The drawn half axes at a fill: the area grows with the water (radius ~ sqrt(fill)). */
export function puddleSize(p: PuddleSite, fill: number): { a: number; c: number } {
  const k = Math.sqrt(fill);
  return { a: p.ra * k, c: p.rc * k };
}
