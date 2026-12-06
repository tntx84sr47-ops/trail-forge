/* COMBAT — sling stones. A sling shot used to fly as a sleep "dart" projectile: it calmed / hurt mobs with dart numbers and
 * could capture animals like a sleep dart. Now the shot is a stone (projectile flag `sling`):
 *  - creatures of the Murk / mobs / bosses: hit with the sling HitHow (HIT_AMOUNT.sling). Classic adds tiredness only
 *    (gentle rules), Hardcore harms — both decided inside hitMobAt / hurtMob as for every other tool;
 *  - animals: a stone never captures, never kills — it only scares the animal away (fear), in every mode;
 *  - RANGED-1 R1: the sling spins in Family too: a stone staggers a mob 0.6 s and calms at half strength (never harms);
 *    the hit is scaled by the spin and the thrower's mastery (`pw`), and a landed stone is practice for the thrower.
 * Deterministic (audit A). */
import { hitMobAt } from './mobs.ts';
import { HIT_AMOUNT } from './bosses.ts';
import { addPractice, MASTERY } from './sling-spin.ts';
import type { CombatEnv } from './mobs.ts';
import type { GameState, Projectile } from '../types.ts';

/** Fear given to an animal hit by a stone (it runs away, as after a missed capture). */
export const STONE_FEAR = 3;

/** One tick of a flying stone at its current position. Returns true when it hit something (remove it). */
export function slingStone(state: GameState, pr: Projectile, env: CombatEnv): boolean {
  const amount = pr.pw === undefined ? undefined : (HIT_AMOUNT.sling ?? 20) * pr.pw; // RANGED-1: spin + mastery (Family ×0.5)
  if (hitMobAt(state, pr.x, pr.y, pr.z, 'sling', env, 1.6, amount)) {
    if (pr.owner) addPractice(state, pr.owner, 'sling', MASTERY.hit);
    return true;
  }
  for (const a of state.animals) {
    if (a.dead) continue;
    if (Math.hypot(a.x - pr.x, a.z - pr.z) < 1.6 && Math.abs(a.y + 0.6 - pr.y) < 1.8) {
      a.fear = Math.max(a.fear, STONE_FEAR);
      if (pr.owner) addPractice(state, pr.owner, 'sling', MASTERY.hit);
      return true;
    }
  }
  return false;
}
