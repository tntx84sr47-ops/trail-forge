/**
 * GFX-58 (ITEMS/GFX) «things land with a splash or a puff». Pure model (no three): what a dropped thing throws up when it
 * comes to rest, and the small life of a thing in the water afterwards. Weight (shared weight.ts, kg × qty) sets the size:
 *  - in deep water: a spray of water and a ring on the surface (a heavy ingot splashes more than a plank);
 *  - a sinking thing sends up a few bubble rings over its first seconds on the bottom;
 *  - a floating thing sends out a slow ripple now and then;
 *  - on land: the ground's own kick (dust, snow, leaves, mud: COMBAT's kickPlan via kickFx.kick, 'step').
 */
import { unitWeight } from '@shared/weight.ts';

/** Only within this distance (m) of the player: nobody sees a splash farther away on a phone. */
export const SPLASH_NEAR = 45;
/** At most this many landing bursts per frame (a crate breaking open drops a dozen piles at once). */
export const BURSTS_PER_FRAME = 4;
export const RIPPLE_EVERY_S = 2.8;
export const BUBBLES = { count: 4, every: 1.1 } as const;

/** How heavy a pile is for its splash: kg of the whole pile, 0.2 … 30. */
export function pileKg(item: string, qty: number): number {
  return Math.max(0.2, Math.min(30, unitWeight(item) * Math.max(1, qty)));
}

/** 0..1 size of a splash or puff by weight (log curve: 0.2 kg ≈ 0.1, 2 kg ≈ 0.5, 30 kg = 1). */
export function sizeOf(kg: number): number {
  return Math.max(0.1, Math.min(1, Math.log10(Math.max(0.2, kg) / 0.2) / Math.log10(150)));
}

export type Part = { kind: 'water' | 'ring'; n: number; scale: number };

/** The splash of a pile landing in deep water (a sinking one throws more water). */
export function splashParts(kg: number, sunk: boolean): Part[] {
  const s = sizeOf(kg);
  return [
    { kind: 'water', n: Math.round(3 + s * (sunk ? 9 : 6)), scale: 0.35 + s * 0.45 },
    { kind: 'ring', n: 1, scale: 0.5 + s * 0.9 },
  ];
}

/** The puff count and scale on land (kickFx.kick 'step' n / scale). */
export function puff(kg: number): { n: number; scale: number } {
  const s = sizeOf(kg);
  return { n: Math.round(2 + s * 5), scale: 0.4 + s * 0.5 };
}

/** A per-pile phase 0..1 from its id, so ripples of piles side by side do not beat together. */
export function phaseOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

export type SplashMemo = { rest: boolean; nextRipple: number; bubbles: number; nextBubble: number };

export type SplashPlan = { burst: 'water' | 'land' | null; ripple: boolean; bubble: boolean };

/**
 * One frame for one pile. `prev` = what the pile was last frame (null: first seen — a pile already lying there throws
 * nothing). Mutates and returns the memo with the plan.
 */
export function splashStep(
  prev: SplashMemo | null,
  d: { id: string; rest?: boolean; float?: boolean; sunk?: boolean },
  time: number,
): { memo: SplashMemo; plan: SplashPlan } {
  const rest = !!d.rest;
  const plan: SplashPlan = { burst: null, ripple: false, bubble: false };
  const memo: SplashMemo = prev ?? { rest, nextRipple: time + RIPPLE_EVERY_S * phaseOf(d.id), bubbles: 0, nextBubble: 0 };
  if (prev && !prev.rest && rest) {
    plan.burst = d.float || d.sunk ? 'water' : 'land';
    if (d.sunk) {
      memo.bubbles = BUBBLES.count;
      memo.nextBubble = time + BUBBLES.every * 0.6;
    }
    memo.nextRipple = time + RIPPLE_EVERY_S * (0.7 + 0.6 * phaseOf(d.id));
  }
  memo.rest = rest;
  if (rest && d.float && time >= memo.nextRipple) {
    plan.ripple = true;
    memo.nextRipple = time + RIPPLE_EVERY_S * (0.8 + 0.4 * phaseOf(d.id + memo.nextRipple.toFixed(0)));
  }
  if (rest && d.sunk && memo.bubbles > 0 && time >= memo.nextBubble) {
    plan.bubble = true;
    memo.bubbles--;
    memo.nextBubble = time + BUBBLES.every;
  }
  return { memo, plan };
}
