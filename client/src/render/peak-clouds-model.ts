/**
 * GFX-PEAK-CLOUDS — pure rules (no three.js): cap and banner clouds clinging to the mountain tops.
 *
 * Real mountains wear clouds: in fair weather a small cap sits just above the summit (air forced up the slope condenses) and
 * a banner trails downwind; when rain comes the cloud thickens and sinks down the slopes, hiding the top. That is what makes
 * a 200 m ridge read as a mountain from the camp. The summits are found once per world from the height field (the highest
 * local tops, well apart); worlds without high land (v1 family worlds) get none and the layer draws nothing.
 */

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

export interface Summit { x: number; y: number; z: number; /** mean ground drop per metre away from the top (8 directions, 120 m) */ slope: number }

/** Tops lower than this (world m) are hills, not mountains: no cap. The v2 ridge tops are ~196–202 m (camp ~8 m). */
export const MIN_SUMMIT = 150;
export const MAX_SUMMITS = 3;
/** Two caps at least this far apart (m). */
export const SUMMIT_SPACING = 260;
/** Puffs per summit (instances); Low quality shows half. */
export const PUFFS = 28;

export const peakCloudsOn = (search: string): boolean => new URLSearchParams(search).get('peakclouds') !== '0';

/** Highest local tops above MIN_SUMMIT inside ±half (m), at least SUMMIT_SPACING apart, highest first. ~10k height samples. */
export function findSummits(heightAt: (x: number, z: number) => number, half = 1000, step = 20): Summit[] {
  const cand: Summit[] = [];
  const n = Math.floor((2 * half) / step) + 1;
  const h: number[] = new Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = heightAt(-half + i * step, -half + j * step);
  for (let j = 1; j < n - 1; j++) {
    for (let i = 1; i < n - 1; i++) {
      const v = h[j * n + i]!;
      if (!(v >= MIN_SUMMIT)) continue;
      let top = true;
      for (let dj = -1; dj <= 1 && top; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && h[(j + dj) * n + i + di]! > v) { top = false; break; }
      if (top) cand.push({ x: -half + i * step, y: v, z: -half + j * step, slope: 0 });
    }
  }
  cand.sort((a, b) => b.y - a.y);
  const out: Summit[] = [];
  for (const c of cand) {
    if (out.length >= MAX_SUMMITS) break;
    if (out.every((o) => Math.hypot(o.x - c.x, o.z - c.z) >= SUMMIT_SPACING)) out.push(c);
  }
  for (const o of out) {
    let drop = 0;
    for (let k = 0; k < 8; k++) drop += o.y - heightAt(o.x + Math.cos((k * Math.PI) / 4) * SLOPE_RING, o.z + Math.sin((k * Math.PI) / 4) * SLOPE_RING);
    o.slope = Math.max(0, drop / 8 / SLOPE_RING);
  }
  return out;
}
/** Ring radius (m) for the mean slope around a top. */
export const SLOPE_RING = 120;

/** How the caps look: share of puffs shown, base height relative to the top (negative = down the slope), puff spread and
 *  stack height (m), downwind banner length (m), darkness 0..1 (rain clouds are grey underneath). */
export interface CapState { amount: number; base: number; spread: number; height: number; banner: number; dark: number; /** 0 = the cap floats level above the top, 1 = it hugs the slopes (base is then above the ground) */ hug: number }

const BY_WEATHER: Record<Weather, CapState> = {
  clear: { amount: 0.42, base: 10, spread: 42, height: 26, banner: 70, dark: 0.05, hug: 0 },
  fog: { amount: 0.75, base: 4, spread: 90, height: 35, banner: 40, dark: 0.25, hug: 0.8 },
  rain: { amount: 0.95, base: 2, spread: 140, height: 45, banner: 90, dark: 0.6, hug: 1 },
  storm: { amount: 1, base: 0, spread: 160, height: 55, banner: 130, dark: 0.78, hug: 1 },
};

export function capTarget(weather: string): CapState {
  return { ...BY_WEATHER[(weather in BY_WEATHER ? weather : 'clear') as Weather] };
}

/** Clouds build and sink over ~20 s of game time, never in one frame. */
export function easeCap(cur: CapState, target: CapState, dt: number): CapState {
  const k = 1 - Math.exp(-Math.max(0, Math.min(dt, 1)) / 20);
  const m = (a: number, b: number) => a + (b - a) * k;
  return {
    amount: m(cur.amount, target.amount), base: m(cur.base, target.base), spread: m(cur.spread, target.spread),
    height: m(cur.height, target.height), banner: m(cur.banner, target.banner), dark: m(cur.dark, target.dark), hug: m(cur.hug, target.hug),
  };
}

/** Deterministic puff seeds (4 per puff, 0..1): angle, radius, height, visibility threshold. */
export function puffSeeds(count: number, seed = 20261214): Float32Array {
  const out = new Float32Array(count * 4);
  let s = seed >>> 0;
  for (let i = 0; i < out.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; out[i] = s / 4294967296; }
  return out;
}

/** World centre of one puff — the JS twin of the vertex shader (tests check the cap sits on its summit). */
export function puffCentre(s: Summit, seed: readonly number[], st: CapState, windDir: { x: number; z: number }, t = 0): { x: number; y: number; z: number } {
  const [a = 0, r = 0, h = 0] = seed;
  const ang = a * Math.PI * 2 + t * 0.01;
  const rad = Math.sqrt(r) * st.spread;
  const down = r * st.banner; // the outer puffs trail downwind: a banner
  return {
    x: s.x + Math.cos(ang) * rad + windDir.x * down,
    y: s.y - s.slope * rad * st.hug + st.base + h * st.height,
    z: s.z + Math.sin(ang) * rad + windDir.z * down,
  };
}

/** Puff billboard radius (m): big soft blobs; the lower, outer ones a bit smaller. */
export const puffRadius = (seed: readonly number[]): number => 22 + 20 * (seed[2] ?? 0.5) * (1 - 0.4 * (seed[1] ?? 0.5));
