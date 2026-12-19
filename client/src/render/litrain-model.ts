/**
 * GFX-LITRAIN (LIVEOPS) — «rain in the light»: the rules, pure (no three.js; litrain.ts and the tests use them).
 * At night the rain is all but invisible — until the drops fall through the light in front of a lit window, where
 * each catches the warm light as a short bright streak. A soft volume in front of every lit pane: drops fall
 * through it at rain speed, brightest close to the glass, fading out with distance and to the sides.
 */

export const LR = {
  /** drops per pane; the volume in front of it: half-width (× pane width), depth out from the glass (m), above the pane top (m) */
  perPane: 44,
  halfW: 1.4,
  depth0: 0.08,
  depth1: 1.9,
  above: 1.0,
  /** fall speed (m/s), streak length (m), width (m) */
  speed: 7.5,
  len: 0.22,
  width: 0.012,
  /** light falloff radius (m) from the pane, peak opacity (additive) */
  reach: 1.5,
  alpha: 0.85,
  maxDrops: 9000,
} as const;

export function litrainOff(search: string): boolean {
  return /[?&]litrain=0\b/.test(search);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** 0..1 how much lit rain: the windows lit and rain falling. */
export function litRainK(lit: number, rain: number): number {
  return clamp01(lit) * smooth(0.05, 0.4, rain);
}

/** A stable 0..1 hash. */
export function hr(n: number): number {
  const s = Math.sin(n * 43.758 + 12.989) * 43758.5453;
  return s - Math.floor(s);
}

/** Where drop i of a pane sits in the volume: across (−1..1 of the half width), out (m from the glass). */
export function dropSlot(i: number, seed: number): { across: number; out: number } {
  return { across: hr(seed * 7.1 + i * 1.37) * 2 - 1, out: LR.depth0 + (LR.depth1 - LR.depth0) * Math.pow(hr(seed * 3.3 + i * 2.71), 1.4) };
}

/** Height of a drop below the volume top at time t (falls H then starts again); its phase offset is its seed. */
export function dropFall(t: number, H: number, seed: number): number {
  if (H <= 0) return 0;
  const k = (((t * LR.speed) / H + seed) % 1 + 1) % 1;
  return k * H;
}

/** Light a drop catches: close to the pane (distance r m) and on its lit side (out > 0). */
export function catchLight(r: number, out: number): number {
  if (out <= 0) return 0;
  return Math.exp(-(r * r) / (LR.reach * LR.reach));
}
