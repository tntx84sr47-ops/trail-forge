/**
 * WORLD W104 WET-STEPS — the shared, pure part (no three, root-testable) between the W103 puddles and the W87 prints.
 * The puddle layer publishes the puddles it draws; the print layer, for each walker step (hero, family members, horses,
 * the cart's wheels), checks it: a step INTO a puddle splashes (drops + a ring, bigger for a hoof) and soaks that walker's
 * feet, and the next steps on dry ground leave dark wet prints, fainter each step, that dry off in under a minute.
 */
import { TRACKS } from './snow-tracks-model.ts';

export const WET = {
  /** Wet prints after leaving a puddle or the shallows. */
  steps: 8,
  /** A wet print on dry ground is gone (dried) after this many seconds at its strongest. */
  dryS: 50,
  /** Damp ground: dark, a little cool (reads on dust, grass and road). */
  tint: [0.025, 0.022, 0.02] as [number, number, number],
  /** Water spreads a wet print a little past the sole / hoof. */
  spread: 1.2,
  /** Wet ground darkens more than a dent shades: alpha × this (the print material's 0.55 → ~0.8 at its strongest). */
  alphaK: 1.5,
  /** Water this shallow (m) soaks the feet without swimming. */
  shallowM: 0.6,
  /** Drops per splash: a foot, a hoof (a horse's step throws more). */
  drops: { foot: 5, hoof: 9, wheel: 7 } as Record<string, number>,
} as const;

/** A drawn puddle (half axes along / across its yaw, water surface y). */
export interface PuddleShape { x: number; z: number; y: number; a: number; c: number; yaw: number }
export interface Splash { x: number; y: number; z: number; drops: number }

/** W113: `water(x, z)` — the v1 brook layer's water surface y there (brook or pond, as drawn and swollen), or null. */
export const wetFeet: { puddles: PuddleShape[]; soaked: Map<string, number>; splashes: Splash[]; water?: ((x: number, z: number) => number | null) | null } = { puddles: [], soaked: new Map(), splashes: [], water: null };

/** The puddle (x, z) stands in, or null. */
export function puddleAt(list: readonly PuddleShape[], x: number, z: number): PuddleShape | null {
  for (const p of list) {
    const dx = x - p.x, dz = z - p.z;
    if (Math.abs(dx) > p.a + 0.1 || Math.abs(dz) > p.a + 0.1) continue;
    // into the puddle's frame: its long axis runs along yaw (sin, cos) as the road does
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    const along = dx * s + dz * c, across = dx * c - dz * s;
    if ((along / p.a) ** 2 + (across / p.c) ** 2 <= 1) return p;
  }
  return null;
}

/** Feet in water: the next WET.steps dry steps leave wet prints. */
export function soak(store: typeof wetFeet, id: string): void {
  store.soaked.set(id, WET.steps);
}

/** A step onto dry ground: its wetness 0..1 (0 = dry feet), and one step less wet after. */
export function wetStep(store: typeof wetFeet, id: string): number {
  const n = store.soaked.get(id) ?? 0;
  if (n <= 0) return 0;
  if (n === 1) store.soaked.delete(id);
  else store.soaked.set(id, n - 1);
  return n / WET.steps;
}

/** Wet prints age this many times faster than a mud / snow print (they dry, not melt). */
export const WET_AGE_K = (TRACKS.holdS + TRACKS.fadeS) / WET.dryS;

/** A weaker (later) wet print starts part dried: its starting age on the print clock. */
export const wetStartAge = (strength: number): number => (1 - Math.max(0, Math.min(1, strength))) * (TRACKS.holdS + TRACKS.fadeS) * 0.6;
