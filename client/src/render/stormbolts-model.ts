/**
 * GFX-STORMBOLTS (LIVEOPS) — «the lightning you see», pure rules (no `three`; root tests import this).
 *
 * B1 cloud-to-ground: the stepped leader zig-zags down from the cloud base with branches; the return stroke lights the
 *    whole tree for an instant, then the restrikes (the existing flash envelope's later pulses) run along the main
 *    channel only, and an afterimage fades. B2 cloud-to-cloud «spider» lightning crawls sideways along the cloud base.
 * Each bolt is drawn on the bearing of the game's own `lightning` fx event, but never closer than BOLT.minDist.
 */
import { lightningEnvelope } from './lightning-model.ts';

export type V3 = [number, number, number];
export type Seg = { a: V3; b: V3; w: number; main: boolean };

export const BOLT = {
  /** the channel is drawn this far out on the strike's bearing: 3× the event's distance, within [minDist, maxDist] (m) */
  minDist: 150,
  maxDist: 320,
  /** cloud base over the ground at the strike (m) */
  baseMin: 120,
  baseMax: 170,
  /** spiders crawl along the cloud base farther out (×this distance), so they sit low enough in the view */
  spiderFar: 2,
  /** a share of strikes are cloud-to-cloud spiders instead */
  spider: 0.3,
  /** at most this many segments in one bolt (the instance budget) */
  maxSegs: 220,
  /** the afterimage after the flash envelope ends (s) */
  afterS: 0.35,
  /** main channel width (m) and the branch width relative to it */
  width: 1.5,
  branchW: 0.45,
} as const;

export function stormboltsOff(search: string): boolean {
  return /[?&]stormbolts=0(&|$)/.test(search);
}

/** Deterministic random stream (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Where to draw the bolt for an event at (ex, ez) seen from the player at (px, pz): same bearing, a safe distance. */
export function boltSpot(px: number, pz: number, ex: number, ez: number, far = 1): { x: number; z: number; d: number } {
  let dx = ex - px, dz = ez - pz;
  const d0 = Math.hypot(dx, dz);
  if (d0 < 1e-3) { dx = 1; dz = 0; } else { dx /= d0; dz /= d0; }
  const d = Math.min(BOLT.maxDist, Math.max(BOLT.minDist, d0 * 3)) * far;
  return { x: px + dx * d, z: pz + dz * d, d };
}

/** A jagged path from a to b: `n` steps, each kinked sideways by up to `jag` × step length (not along the main axis). */
function jagged(a: V3, b: V3, n: number, jag: number, r: () => number): V3[] {
  const pts: V3[] = [a];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const step = len / n;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    pts.push([
      a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 2 * jag * step,
      a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 0.6 * jag * step,
      a[2] + (b[2] - a[2]) * t + (r() - 0.5) * 2 * jag * step,
    ]);
  }
  pts.push(b);
  return pts;
}

/**
 * B1: a cloud-to-ground bolt from the cloud base over (x, z) down to the ground at `ground` (m). The main channel drifts
 * a little sideways as it comes down; branches leave it downward and stop in the air, smaller ones off the branches.
 */
export function groundBolt(seed: number, x: number, z: number, ground: number): Seg[] {
  const r = rng(seed);
  const base = ground + BOLT.baseMin + r() * (BOLT.baseMax - BOLT.baseMin);
  const top: V3 = [x + (r() - 0.5) * 40, base, z + (r() - 0.5) * 40];
  const foot: V3 = [x, ground, z];
  const main = jagged(top, foot, 26, 0.9, r);
  const segs: Seg[] = [];
  for (let i = 0; i + 1 < main.length; i++) segs.push({ a: main[i]!, b: main[i + 1]!, w: BOLT.width, main: true });
  const branch = (from: V3, dir: V3, len: number, w: number, depth: number) => {
    const end: V3 = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
    const pts = jagged(from, end, Math.max(3, Math.round(len / 9)), 0.8, r);
    for (let i = 0; i + 1 < pts.length && segs.length < BOLT.maxSegs; i++) {
      segs.push({ a: pts[i]!, b: pts[i + 1]!, w: w * (1 - (0.6 * i) / pts.length), main: false });
      if (depth < 1 && r() < 0.16) {
        const a = r() * Math.PI * 2;
        branch(pts[i]!, norm([Math.cos(a), -0.8 - r(), Math.sin(a)]), len * (0.3 + r() * 0.25), w * 0.6, depth + 1);
      }
    }
  };
  const nb = 4 + Math.floor(r() * 4);
  for (let k = 0; k < nb && segs.length < BOLT.maxSegs; k++) {
    const i = 2 + Math.floor(r() * (main.length * 0.7));
    const a = r() * Math.PI * 2;
    branch(main[i]!, norm([Math.cos(a), -0.5 - r() * 0.9, Math.sin(a)]), 25 + r() * 45, BOLT.width * BOLT.branchW, 0);
  }
  return segs;
}

/** B2: a spider: a long crawl along the cloud base with side forks, all in the air. */
export function spiderBolt(seed: number, x: number, z: number, ground: number): Seg[] {
  const r = rng(seed);
  const y = ground + BOLT.baseMin + r() * (BOLT.baseMax - BOLT.baseMin) - 10;
  const a = r() * Math.PI * 2, L = 160 + r() * 140;
  const p0: V3 = [x - (Math.cos(a) * L) / 2, y, z - (Math.sin(a) * L) / 2];
  const p1: V3 = [x + (Math.cos(a) * L) / 2, y + (r() - 0.5) * 20, z + (Math.sin(a) * L) / 2];
  const main = jagged(p0, p1, 30, 0.7, r);
  const segs: Seg[] = [];
  for (let i = 0; i + 1 < main.length; i++) segs.push({ a: main[i]!, b: main[i + 1]!, w: BOLT.width * 0.8, main: true });
  const nb = 6 + Math.floor(r() * 5);
  for (let k = 0; k < nb && segs.length < BOLT.maxSegs; k++) {
    const i = 1 + Math.floor(r() * (main.length - 2));
    const b = r() * Math.PI * 2, len = 20 + r() * 40;
    const end: V3 = [main[i]![0] + Math.cos(b) * len, main[i]![1] - r() * 12, main[i]![2] + Math.sin(b) * len];
    const pts = jagged(main[i]!, end, 5, 0.8, r);
    for (let j = 0; j + 1 < pts.length && segs.length < BOLT.maxSegs; j++) segs.push({ a: pts[j]!, b: pts[j + 1]!, w: BOLT.width * 0.35, main: false });
  }
  return segs;
}

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/**
 * Brightness at t s after the strike: the flash envelope (strike, flicker gap, restrike, fade) for the main channel;
 * branches only in the first stroke; then a faint afterimage. Returns [main, branch, after] (0..1).
 */
export function boltLight(t: number): [number, number, number] {
  if (t < 0) return [0, 0, 0];
  const env = lightningEnvelope(t);
  const branch = t < 0.07 ? 1 : t < 0.22 ? 0 : 0.25 * env;
  const end = 0.6;
  const after = t < end ? 0 : t < end + BOLT.afterS ? 0.35 * (1 - (t - end) / BOLT.afterS) : 0;
  return [env, branch, after];
}

/** Is this strike a spider (deterministic per seed)? */
export function isSpider(seed: number): boolean {
  return rng(seed ^ 0x51d3)() < BOLT.spider;
}
