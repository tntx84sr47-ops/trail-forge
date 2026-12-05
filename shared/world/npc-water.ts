/**
 * T-36 — villagers keep their feet dry. `villagerWet(ctx)` answers "is (x, z) water deeper than a splash?" for the
 * village sim: the lake in both world versions, plus the rivers in v2 (a bridge deck is dry). The sim steers around
 * such water instead of wading in (seen in Lakeside of a v1 world: villagers standing waist-deep in the lake).
 * Only where villagers walk changes; saves, villages and buildings are untouched (family v1 worlds stay as they are).
 */
import type { HeightContext } from '../terrain.ts';
import { SHALLOW_MAX, waterAt } from './water.ts';

const SWIM_DEPTH = 1.3; // BALANCE.swim.swimDepth; only the depth matters here

export function villagerWet(c: HeightContext): (x: number, z: number) => boolean {
  return (x, z) => waterAt(c, x, z, SWIM_DEPTH).depth > SHALLOW_MAX;
}

/** Yaw offsets tried in order when the straight step would enter water: straight, then wider turns both ways (never past 69°). */
export const DETOUR_YAWS = [0, 0.6, -0.6, 1.2, -1.2] as const; // ≤ 69°: every step still gets closer to the target, so a detour always ends
