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

/** W105 PUDDLES-V1: the family's v1 world has no road model — puddles collect in the low, flat hollows of the trodden
 *  ground round the camp and inside the villages instead. */
export const PUDDLE_V1 = {
  /** Candidate grid step (m) and probe radius for the dip / slope. */
  gridM: 4,
  probeM: 2.5,
  /** Round the camp this far; inside a village its radius (default when unknown). */
  campR: 60,
  villageR: 28,
  /** How many at most: round the camp, per village. */
  camp: 14,
  village: 5,
  /** Keep off the lake: ground at least this far above the water level (m). */
  aboveWaterM: 0.35,
  maxSlope: 0.06,
  /** W106: on the trodden footpaths (puddles gather in the ruts): one try every this many metres, at most this many in
   *  all, a shallower dip is enough (packed earth does not soak), and they come a little smaller and stretched along. */
  pathEveryM: 9,
  pathMax: 26,
  pathDipK: 0.5,
  pathR: 0.8,
  /** a rut holds water on a gentle grade too (the ground under a footpath is packed) */
  pathMaxSlope: 0.09,
} as const;

export function puddleSitesV1(c: HeightContext, seed: number, villages: readonly { x: number; z: number; r?: number }[], paths: readonly { width: number; pts: readonly { x: number; z: number }[] }[] = []): PuddleSite[] {
  const out: PuddleSite[] = [];
  const areas = [{ x: c.camp.x, z: c.camp.z, r: PUDDLE_V1.campR, n: PUDDLE_V1.camp }, ...villages.map((v) => ({ x: v.x, z: v.z, r: v.r ?? PUDDLE_V1.villageR, n: PUDDLE_V1.village }))];
  let ai = 0;
  for (const ar of areas) {
    ai++;
    const cands: { s: PuddleSite; score: number }[] = [];
    const g = PUDDLE_V1.gridM, pr = PUDDLE_V1.probeM;
    for (let gx = -ar.r; gx <= ar.r; gx += g) {
      for (let gz = -ar.r; gz <= ar.r; gz += g) {
        if (gx * gx + gz * gz > ar.r * ar.r) continue;
        const h1 = hash01(Math.round(gx * 7 + ai * 1009), Math.round(gz * 13) + seed);
        const x = ar.x + gx + (h1 - 0.5) * g * 0.8, z = ar.z + gz + (hash01(Math.round(gz * 11 + ai), Math.round(gx * 5) + seed + 3) - 0.5) * g * 0.8;
        if (Math.hypot(x - c.camp.x, z - c.camp.z) < 4) continue; // not in the fire
        const y = c.heightAt(x, z);
        if (y < c.waterLevel + PUDDLE_V1.aboveWaterM) continue;
        const ya = c.heightAt(x + pr, z), yb = c.heightAt(x - pr, z), yc = c.heightAt(x, z + pr), yd = c.heightAt(x, z - pr);
        const dip = (ya + yb + yc + yd) / 4 - y;
        const slope = Math.max(Math.abs(ya - yb), Math.abs(yc - yd)) / (2 * pr);
        if (dip < PUDDLE.minDip || slope > PUDDLE_V1.maxSlope) continue;
        const r = PUDDLE.r[0] + (PUDDLE.r[1] - PUDDLE.r[0]) * hash01(Math.round(x * 3), Math.round(z * 3) + seed);
        const stretch = 1 + 0.6 * h1;
        const t = Math.max(0.02, Math.min(0.6, 0.32 - dip * 12 + slope * 3 + (h1 - 0.5) * 0.2));
        cands.push({ s: { x, z, y, ra: r * Math.sqrt(stretch), rc: r / Math.sqrt(stretch), yaw: h1 * Math.PI * 2, t }, score: dip * 40 - slope * 6 + h1 * 0.15 });
      }
    }
    cands.sort((p, q) => q.score - p.score);
    let took = 0;
    for (const cd of cands) {
      if (took >= ar.n) break;
      if (out.some((q) => Math.hypot(q.x - cd.s.x, q.z - cd.s.z) < PUDDLE.spacingM)) continue;
      out.push(cd.s);
      took++;
    }
  }
  // W106: in the ruts of the footpaths, stretched along the path
  let onPaths = 0, pi = 0;
  const pr = PUDDLE_V1.probeM;
  for (const path of paths) {
    pi++;
    const pts = path.pts;
    let next = PUDDLE_V1.pathEveryM * (0.4 + 0.6 * hash01(pi * 31, seed + 17));
    let s = 0;
    for (let i = 1; i < pts.length - 1 && onPaths < PUDDLE_V1.pathMax; i++) {
      s += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
      if (s < next) continue;
      next = s + PUDDLE_V1.pathEveryM * (0.7 + 0.6 * hash01(i * 7 + pi, seed + 5));
      const a = pts[i - 1]!, b = pts[i + 1]!, q = pts[i]!;
      const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
      const h = hash01(i * 13 + pi * 101, seed + 29);
      const off = (h - 0.5) * path.width * 0.45;
      const x = q.x + (tz / tl) * off, z = q.z - (tx / tl) * off;
      if (Math.hypot(x - c.camp.x, z - c.camp.z) < 6) continue;
      const y = c.heightAt(x, z);
      if (y < c.waterLevel + PUDDLE_V1.aboveWaterM) continue;
      const ya = c.heightAt(x + pr, z), yb = c.heightAt(x - pr, z), yc = c.heightAt(x, z + pr), yd = c.heightAt(x, z - pr);
      const dip = (ya + yb + yc + yd) / 4 - y;
      const slope = Math.max(Math.abs(ya - yb), Math.abs(yc - yd)) / (2 * pr);
      if (dip < PUDDLE.minDip * PUDDLE_V1.pathDipK || slope > PUDDLE_V1.pathMaxSlope) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < PUDDLE.spacingM)) continue;
      const r = (PUDDLE.r[0] + (PUDDLE.r[1] - PUDDLE.r[0]) * h) * PUDDLE_V1.pathR;
      const stretch = 1.5 + 0.5 * h;
      const t = Math.max(0.02, Math.min(0.6, 0.3 - dip * 12 + slope * 3));
      out.push({ x, z, y, ra: r * Math.sqrt(stretch), rc: r / Math.sqrt(stretch), yaw: Math.atan2(tx, tz), t });
      onPaths++;
    }
  }
  return out;
}
