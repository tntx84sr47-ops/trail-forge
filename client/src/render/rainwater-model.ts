/**
 * GFX-RAINWATER (LIVEOPS) — «rain that lands», pure rules (no `three`; root tests import this).
 *
 * R1 raindrop rings: every drop that hits still water leaves a small quick ring. Drawn as one patch on the water near the
 *    camera (at the nearest water sheet's level, GFX-MIST water); the rings come from hash cells in the shader. The ground
 *    above the water hides the patch by depth, so rings show only on the water.
 * R2 ground splashes: tiny crowns and specks where drops hit the ground round the camera (recycled sprites).
 * R3 storm spray: a low pale haze of spray hugging the ground in a downpour (a few soft sprites drifting with the wind).
 */
import type { WaterField } from './waterlife-model.ts';

export type Weather = 'clear' | 'rain' | 'storm' | 'fog';

export const RW = {
  /** R1: the water patch half-size (m) and the ring cell size (m) */
  patch: 24,
  cell: 0.9,
  /** R1: the nearest water sheets the patch follows, and the patch grid resolution */
  sheets: 16,
  grid: 40,
  /** R1: a ring's life (s) and final radius (m) */
  ringLife: 0.6,
  ringR: 0.36,
  /** R2: splash sprites, their life (s), the ring they land in (m) */
  splashes: 160,
  splashLife: 0.28,
  splashNear: 1.5,
  splashFar: 14,
  /** R3: spray sprites, their life (s), size (m) */
  sprays: 36,
  sprayLife: [5, 9] as const,
  spraySize: [5, 9] as const,
  sprayFar: 30,
  /** how fast the rain strength follows the weather (per second) */
  ease: 0.35,
} as const;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function rainwaterOff(search: string): boolean {
  return /[?&]rainwater=0(&|$)/.test(search);
}

/** The rain strength the layer eases toward: rain 0.6, storm 1, otherwise 0. */
export function rainTarget(weather: Weather): number {
  return weather === 'storm' ? 1 : weather === 'rain' ? 0.6 : 0;
}

/** Ease the current strength toward the target over dt seconds. */
export function easeRain(cur: number, target: number, dt: number): number {
  const step = RW.ease * Math.max(0, dt);
  return cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
}

/** R1: the share of ring cells with a drop each cycle (0..1) for a rain strength k. */
export function ringDensity(k: number): number {
  return clamp(k, 0, 1) * 0.75;
}

/** R2: ground splashes per second in the splash ring for a rain strength k (scaled down on lower graphics). */
export function splashRate(k: number, quality: string): number {
  const q = quality === 'low' ? 0.35 : quality === 'medium' ? 0.65 : 1;
  return clamp(k, 0, 1) * 520 * q;
}

/** R3: spray amount (0..1): only the downpour (strength above the plain rain), none on Low. */
export function sprayK(k: number, quality: string): number {
  if (quality === 'low') return 0;
  return clamp((k - 0.65) / 0.3, 0, 1);
}

/** R2: where a splash lands: a random spot in the forward half-ring round the camera (dir = camera forward on xz). */
export function splashSpot(cx: number, cz: number, fx: number, fz: number, r: () => number): { x: number; z: number } {
  const fl = Math.hypot(fx, fz) || 1;
  const base = Math.atan2(fz / fl, fx / fl);
  const a = base + (r() - 0.5) * Math.PI * 1.3;
  const d = RW.splashNear + Math.sqrt(r()) * (RW.splashFar - RW.splashNear);
  return { x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d };
}

/** R1: up to `max` water sheets nearest the camera (centre within reach): the patch's vertices take their height from them. */
export function patchSheets(f: WaterField | null, cx: number, cz: number, max = RW.sheets): { x: number; z: number; y: number; r: number }[] {
  if (!f) return [];
  const reach = RW.patch + 30;
  return f.sheets
    .filter((s) => Math.abs(s.x - cx) < reach && Math.abs(s.z - cz) < reach && Math.hypot(s.x - cx, s.z - cz) - s.r < RW.patch)
    .map((s) => ({ s, d: Math.hypot(s.x - cx, s.z - cz) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((o) => o.s);
}

/**
 * R1: the water surface at (x, z) from the nearby sheets (the same blend the patch's vertex shader does): inverse-square
 * distance weights over the sheets whose reach covers the point; null where none does (no water: the vertex is dropped).
 */
export function surfaceAt(sheets: readonly { x: number; z: number; y: number; r: number }[], x: number, z: number): number | null {
  let sw = 0, sy = 0;
  for (const s of sheets) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d > s.r * 2.2 + 4) continue;
    const w = 1 / (d * d + 1);
    sw += w;
    sy += w * s.y;
  }
  return sw > 0 ? sy / sw : null;
}

/** R1: a ring at u ∈ [0,1] of its life: radius (fraction) and strength — quick to open, quick to fade. */
export function dropRing(u: number): { r: number; a: number } {
  const v = clamp(u, 0, 1);
  return { r: 1 - (1 - v) ** 2.5, a: v <= 0 || v >= 1 ? 0 : (1 - v) ** 2 };
}
