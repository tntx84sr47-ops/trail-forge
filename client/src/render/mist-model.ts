/**
 * GFX-MIST — pure rules (no three.js; render/mist.ts and the tests use it): when visible mist lies on the water and in
 * the low ground, how thick, and where its banks sit.
 *
 * Radiation mist forms on still, clear nights over water and wet low ground as the air cools; it is thickest around
 * sunrise (the coldest hour, sky .25) and burns off within an hour or two as the sun climbs. A little forms again in
 * the evening over the water. Fog weather is mist everywhere; rain leaves the valleys steaming; wind tears it up and a
 * storm clears it. Mist lies in thin layers a few metres deep, so it is drawn as stacked soft sheets just above the
 * surface, drifting downwind.
 */

export const MIST = {
  /** Sheet spacing along a river and over the lake (m). */
  riverStep: 16,
  lakeStep: 22,
  /** Sheet radius (m): the river's own width × this, at least rMin. */
  rMin: 9,
  /** Layers per sheet and their height steps above the surface (m). */
  layers: 3,
  layerStep: 1.1,
  /** Drawn within this distance per quality (m); none on Low. */
  reach: { low: 0, medium: 220, high: 360, ultra: 480 } as Readonly<Record<string, number>>,
  /** Fades out within this distance of the camera (m), so it never walls off the screen. */
  nearFade: 7,
} as const;

export const mistOn = (search: string): boolean => new URLSearchParams(search).get('mist') !== '0';

const bell = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));

/**
 * Mist thickness 0..1 over water at day time `t` (0..1, sky: .25 sunrise, .5 noon, .75 sunset), for the weather and
 * the wind strength (windU.str, ~0.2 calm … 1 gale) and how soaked the ground is (fx.wet 0..1).
 */
export function mistLevel(t: number, weather: string, wind: number, wet = 0): number {
  const d = ((t % 1) + 1) % 1;
  // night mist builds after dusk, peaks just after sunrise, burns off by mid-morning; a lighter evening one at the water
  const night = d < 0.25 ? 0.45 + 0.35 * (d / 0.25) : d > 0.82 ? 0.45 * Math.min(1, (d - 0.82) / 0.1) : 0;
  const dawn = bell(d, 0.27, 0.045);
  const burn = d > 0.27 && d < 0.4 ? 1 - (d - 0.27) / 0.13 : 0;
  const evening = 0.35 * bell(d, 0.79, 0.03);
  let m = Math.max(night, dawn, 0.9 * burn ** 1.5, evening);
  if (weather === 'fog') m = Math.max(m, 0.95);
  else if (weather === 'rain') m = Math.min(1, m + 0.3 * (d > 0.22 && d < 0.85 ? 1 : 0.5));
  else if (weather === 'storm') m *= 0.15;
  // soaked ground steams as it warms: after rain the morning mist is thicker and lingers
  if (weather !== 'storm') m = Math.min(1, m + 0.25 * Math.max(0, Math.min(1, wet)) * (d > 0.2 && d < 0.45 ? 1 : 0.4));
  // wind tears it up
  m *= Math.max(0, 1 - 0.75 * Math.max(0, wind - 0.25));
  return Math.max(0, Math.min(1, m));
}

/** M2: how much of the water's mist the low ground gets (it pools only where it is thick). */
export const lowlandShare = (level: number): number => Math.max(0, (level - 0.35) / 0.65) * 0.8;

export interface MistRiver {
  id: string;
  width: number;
  pts: readonly { x: number; z: number; s: number; surface: number }[];
}

export interface MistEnv {
  rivers: readonly MistRiver[];
  lake: { x: number; z: number; level: number; radius: number; inLake(x: number, z: number): boolean } | null;
}

export interface MistSheet {
  x: number;
  z: number;
  /** water surface (m) */
  y: number;
  r: number;
  /** 0..1, a fixed per-sheet phase for the noise */
  phase: number;
  /** 'water' (M1) or 'low' (M2) */
  kind: 'water' | 'low';
}

/** Fast deterministic hash → [0, 1). */
export function hash01(s: string, k: number): number {
  let h = 2166136261 ^ k;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** M1: the mist sheets on the rivers (along the channel) and on the lake (a jittered grid inside it). */
export function waterSheets(env: MistEnv): MistSheet[] {
  const out: MistSheet[] = [];
  for (const r of env.rivers) {
    const p = r.pts;
    let next = 0;
    for (let i = 0; i < p.length; i++) {
      if (p[i]!.s < next) continue;
      next = p[i]!.s + MIST.riverStep;
      if (env.lake?.inLake(p[i]!.x, p[i]!.z)) continue; // the lake has its own
      out.push({ x: p[i]!.x, z: p[i]!.z, y: p[i]!.surface, r: Math.max(MIST.rMin, r.width * 1.6), phase: hash01(r.id, i), kind: 'water' });
    }
  }
  const L = env.lake;
  if (L) {
    const n = Math.ceil(L.radius / MIST.lakeStep);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const u = hash01('lake', i * 131 + j);
      const x = L.x + (i + (u - 0.5) * 0.6) * MIST.lakeStep, z = L.z + (j + (hash01('lake', i * 131 + j + 7) - 0.5) * 0.6) * MIST.lakeStep;
      if (!L.inLake(x, z)) continue;
      out.push({ x, z, y: L.level, r: MIST.lakeStep * 0.8, phase: u, kind: 'water' });
    }
  }
  return out;
}
