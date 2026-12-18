/**
 * GFX-WETBANKS (LIVEOPS) — «wet river banks»: the rules, pure (no three.js; wetbanks.ts and the tests use them).
 * The ground at a river's waterline is wet and darker for a hand's height up the bank. The current and the wind slap
 * small wavelets onto it, so a narrow glossy edge licks up and back every couple of seconds, moving downstream; in
 * rain the whole bank darkens. The wetness law is GFX-WETSHORE's (wetshore-model.ts), with a river's small, quick lap.
 */
import { WS } from './wetshore-model';

export const WB = {
  /** rows of the strip from the waterline (m along the bank's outward normal; − = under the water) */
  rows: [-0.6, -0.2, 0.12, 0.45, 0.9, 1.6, 2.6] as readonly number[],
  /** the waterline search: from this share of the half width outward, in steps (m), at most this far past the edge */
  fromK: 0.3,
  step: 0.2,
  beyondM: 5,
  /** a break in the strip where the waterline jumps this far between two river points (m): a mouth, a bridge pier */
  gapM: 2.5,
  lift: 0.05,
  /** lap: run-up (m of height) calm / with the current and wind; period (s); its travel downstream (m per cycle) */
  lapLo: 0.012,
  lapStr: 0.035,
  period: 2.6,
  waveM: 3.7,
  /** a river's level rises and falls with the day's flow: the bank stays damp up to its recent high water (m) */
  highLo: 0.14,
  highHi: 0.32,
  highK: 0.8,
  /** looks (premultiplied): wet darkening, sheet gloss, foam */
  dark: WS.dark,
  gloss: 0.55,
  foam: 0.25,
  farLo: 90,
  farHi: 160,
} as const;

export function wetbanksOff(search: string): boolean {
  return /[?&]wetbanks=0\b/.test(search);
}

/**
 * Distance (m) from the river line along (nx, nz) to the waterline: the first point where the ground rises above the
 * water surface. null when the ground never rises within reach (a flooded flat, a lake mouth).
 */
export function waterline(heightAt: (x: number, z: number) => number, x: number, z: number, nx: number, nz: number, surface: number, half: number): number | null {
  const to = half + WB.beyondM;
  let prevD = half * WB.fromK, prevH = heightAt(x + nx * prevD, z + nz * prevD) - surface;
  if (prevH > 0) return prevD; // already dry here: a narrow brook
  for (let d = prevD + WB.step; d <= to; d += WB.step) {
    const h = heightAt(x + nx * d, z + nz * d) - surface;
    if (h > 0) return prevD + (d - prevD) * (-prevH / (h - prevH)); // between the two samples, linearly
    prevD = d;
    prevH = h;
  }
  return null;
}

/** 0..1 the river-bank damp from the recent high water at height h (m above the water). */
export function highWater(h: number): number {
  const t = Math.max(0, Math.min(1, (h - WB.highLo) / (WB.highHi - WB.highLo)));
  return h <= 0 ? 1 : WB.highK * (1 - t * t * (3 - 2 * t));
}

/** Lap run-up height (m) with the wind strength 0..1. */
export function lapUp(str: number): number {
  return WB.lapLo + WB.lapStr * Math.max(0, Math.min(1, str));
}
