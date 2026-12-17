/**
 * GFX-29 (ITEMS/GFX): what cooks on the fire. While the hero's running craft (craftQueue[0]) is a campfire recipe and
 * a built campfire is near, the fire shows the work: meat strips on a spit (jerky), a loaf on a hot stone (bread), or a
 * small pot over the flames (resin, waxed leather, charcoal and any other campfire recipe), browning from raw to done
 * with the current unit's progress. Pure model, without three: what is cooking where, and how done it is.
 */
import type { GameState } from '@shared/types.ts';
import { RECIPES } from '@shared/data.ts';

export type CookLook = 'spit' | 'loaf' | 'pot';
/** Recipes with their own look; any other campfire recipe uses the pot. */
export const COOK_LOOK: Readonly<Record<string, CookLook>> = { craft_jerky: 'spit', craft_bread: 'loaf' };
/** The hero works at a fire within this distance (the craft station reach). */
export const FIRE_NEAR = 4;

export type Cooking = { recipe: string; look: CookLook; fire: { uid: string; x: number; y: number; z: number }; t: number };

const stationOf = (recipe: string): string | undefined => (RECIPES.find((r) => r.id === recipe)?.meta as { station?: string } | undefined)?.station;

/** How far the current unit of a job is (0 raw … 1 done): batches cook one unit after another. */
export function unitDone(job: { qty: number; progress: number; duration: number }): number {
  const qty = Math.max(1, Math.floor(job.qty) || 1);
  const unit = job.duration > 0 ? job.duration / qty : 0;
  if (!(unit > 0)) return 0;
  const p = Math.max(0, Math.min(job.duration, job.progress));
  if (p >= job.duration) return 1;
  return Math.max(0, Math.min(1, (p % unit) / unit));
}

/** What is cooking now, or null (no job, not a campfire recipe, no built campfire near the hero). */
export function cookingNow(state: GameState): Cooking | null {
  const job = state.craftQueue?.[0];
  if (!job || stationOf(job.recipeId) !== 'campfire') return null;
  const p = state.player.position;
  let fire: Cooking['fire'] | null = null;
  let best = FIRE_NEAR;
  for (const b of state.builds ?? []) {
    if (b.id !== 'campfire' || (b.stage ?? 'done') !== 'done') continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= best) {
      best = d;
      fire = { uid: b.uid, x: b.x, y: b.y, z: b.z };
    }
  }
  if (!fire) return null;
  return { recipe: job.recipeId, look: COOK_LOOK[job.recipeId] ?? 'pot', fire, t: unitDone(job) };
}

/** Raw → done colours of the food (meat browns and darkens, dough bakes golden-brown, the pot's contents thicken dark). */
const RAMP: Record<CookLook, [number, number]> = { spit: [0xb5483a, 0x5b2a1a], loaf: [0xe8d6a8, 0xa86a32], pot: [0x9a7a34, 0x3a2812] };

/** The food colour at doneness t (0..1), linear in RGB. */
export function doneColor(look: CookLook, t: number): number {
  const [a, b] = RAMP[look];
  const k = Math.max(0, Math.min(1, t));
  let out = 0;
  for (const sh of [16, 8, 0]) {
    const ca = (a >> sh) & 255;
    const cb = (b >> sh) & 255;
    out |= Math.round(ca + (cb - ca) * k) << sh;
  }
  return out;
}
