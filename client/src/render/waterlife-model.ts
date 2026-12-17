/**
 * GFX-WATERLIFE (LIVEOPS) — «life on the water», pure rules (no `three`; root tests import this).
 *
 * W1 rise rings: fish taking flies at the surface leave slow expanding double rings on calm water. They rise most at dawn
 *    and dusk (when the insects hatch), a little by day and at night, hardly in rain, not at all in a storm.
 * W2 a fish now and then leaps clear of the water in a short silver arc and falls back with a splash ring.
 * W3 dragonflies over the water near the shore on warm, clear days: hover, dart, hover.
 * The water comes from GFX-MIST's environment (lake, rivers, tarns on both worlds): `waterSheets` gives centres with a
 * surface height; a spot is kept only where the ground under it is at least `minDepth` below the surface.
 */
import { type MistEnv, waterSheets } from './mist-model.ts';

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type Season = 'wet' | 'dry';

export const WL = {
  /** instance slots: rings (rises and splashes), fish, dragonflies */
  rings: 10,
  fish: 2,
  flies: 4,
  /** spots are picked between these distances from the camera (m) */
  near: 5,
  far: 38,
  /** water at least this deep (m) */
  minDepth: 0.3,
  /** a rise ring: life (s) and final radius (m) */
  ringLife: [2.6, 4.2] as const,
  ringR: [1.1, 2.0] as const,
  /** a leap: duration (s), height (m), length of the arc (m) */
  leapS: [0.55, 0.8] as const,
  leapH: [0.55, 1.0] as const,
  leapL: [1.0, 1.8] as const,
  /** fish length (m) */
  fishLen: [0.42, 0.6] as const,
  /** a dragonfly patrols round its anchor for this long (s), within this radius (m) */
  flyLife: [25, 45] as const,
  flyR: 3.2,
  /** drawn size (m): about twice a real dragonfly, so it reads from the game camera */
  flySize: 0.34,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const bell = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

export function waterlifeOff(search: string): boolean {
  return /[?&]waterlife=0(&|$)/.test(search);
}

/** W1: fish rises per minute near the player (on water within reach). */
export function riseRate(tod: number, weather: Weather): number {
  const t = ((tod % 1) + 1) % 1;
  const dayK = t > 0.25 && t < 0.75 ? 1 : 0;
  let r = 1.5 + 2.5 * dayK + 14 * bell(t, 0.28, 0.045) + 16 * bell(t, 0.755, 0.05);
  if (weather === 'storm') return 0;
  if (weather === 'rain') r *= 0.25;
  return r;
}

/** W2: leaps per minute: a share of the rises (more at dusk, the evening rise). */
export function leapRate(tod: number, weather: Weather): number {
  return riseRate(tod, weather) * (0.09 + 0.05 * bell(((tod % 1) + 1) % 1, 0.76, 0.05));
}

/** W3: dragonflies out (0..1): warm clear daytime, more in the wet season; none in rain, storm or fog. */
export function flyK(tod: number, weather: Weather, season: Season): number {
  if (weather !== 'clear') return 0;
  const t = ((tod % 1) + 1) % 1;
  const day = clamp((t - 0.33) / 0.05, 0, 1) * clamp((0.71 - t) / 0.05, 0, 1);
  return day * (season === 'wet' ? 1 : 0.6);
}

/** W2: the leap arc at u ∈ [0,1]: height over the water (fraction of the top) and the body's pitch (rad, nose up > 0). */
export function leapArc(u: number): { h: number; pitch: number } {
  const v = clamp(u, 0, 1);
  return { h: 4 * v * (1 - v), pitch: Math.atan(4 * (1 - 2 * v)) * 0.9 };
}

/** W1: a ring's radius (fraction of its final radius) and its strength at u ∈ [0,1] of its life. */
export function ringAt(u: number): { r: number; a: number } {
  const v = clamp(u, 0, 1);
  return { r: 1 - (1 - v) ** 3, a: v <= 0 || v >= 1 ? 0 : (1 - v) ** 1.5 * clamp(v / 0.06, 0, 1) };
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

export type WaterSpot = { x: number; z: number; y: number };
export type WaterField = { sheets: readonly { x: number; z: number; y: number; r: number }[]; env: MistEnv };

export function waterField(env: MistEnv): WaterField {
  return { env, sheets: waterSheets(env).map((s) => ({ x: s.x, z: s.z, y: s.y, r: s.r })) };
}

/** The water sheets whose centre is within reach of (cx, cz). */
export function sheetsNear(f: WaterField, cx: number, cz: number): WaterField['sheets'] {
  const R = WL.far + 30;
  return f.sheets.filter((s) => Math.abs(s.x - cx) < R && Math.abs(s.z - cz) < R && Math.hypot(s.x - cx, s.z - cz) < R);
}

/** Is (x, z) water at least `depth` deep under the surface y? (the lake also has its own outline test) */
export function deepWater(f: WaterField, x: number, z: number, y: number, depth: number = WL.minDepth): boolean {
  const L = f.env.lake;
  if (L && Math.abs(L.level - y) < 0.01 && Math.hypot(x - L.x, z - L.z) < L.radius + 5 && !L.inLake(x, z)) return false;
  const h = f.env.height;
  if (!h) return !!L && L.inLake(x, z);
  return y - h(x, z) >= depth;
}

/** Pick a spot on deep enough water between WL.near and WL.far of the camera, or null (tries a few times). */
export function pickSpot(f: WaterField, near: WaterField['sheets'], cx: number, cz: number, rand: () => number, tries = 8): WaterSpot | null {
  if (!near.length) return null;
  for (let k = 0; k < tries; k++) {
    const s = near[Math.floor(rand() * near.length)]!;
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * s.r * 0.7;
    const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
    const dc = Math.hypot(x - cx, z - cz);
    if (dc < WL.near || dc > WL.far) continue;
    if (!deepWater(f, x, z, s.y)) continue;
    return { x, z, y: s.y };
  }
  return null;
}

/** W3: a dragonfly's anchor must be near a shore: deep water here, but dry ground within `reach` m round it. */
export function nearShore(f: WaterField, p: WaterSpot, reach = 7): boolean {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (!deepWater(f, p.x + Math.cos(a) * reach, p.z + Math.sin(a) * reach, p.y, 0.02)) return true;
  }
  return false;
}

/** Wait (s) to the next event of a Poisson process at `perMin` per minute; Infinity when the rate is 0. */
export function nextGap(perMin: number, rand: () => number): number {
  if (!(perMin > 0)) return Infinity;
  return -Math.log(1 - rand() * 0.999) * (60 / perMin);
}
