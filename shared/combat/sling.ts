/* COMBAT — sling stones. A sling shot used to fly as a sleep "dart" projectile: it calmed / hurt mobs with dart numbers and
 * could capture animals like a sleep dart. Now the shot is a stone (projectile flag `sling`):
 *  - creatures of the Murk / mobs / bosses: hit with the sling HitHow (HIT_AMOUNT.sling). Classic adds tiredness only
 *    (gentle rules), Hardcore harms — both decided inside hitMobAt / hurtMob as for every other tool;
 *  - animals: a stone never captures, never kills — it only scares the animal away (fear), in every mode;
 *  - the sling cannot be aimed in Family at all (create-game aim rule), so nothing changes there.
 * Deterministic (audit A). */
import { hitMobAt } from './mobs.ts';
import type { CombatEnv } from './mobs.ts';
import type { GameState, Projectile } from '../types.ts';

/** Fear given to an animal hit by a stone (it runs away, as after a missed capture). */
export const STONE_FEAR = 3;

/** One tick of a flying stone at its current position. Returns true when it hit something (remove it). */
export function slingStone(state: GameState, pr: Projectile, env: CombatEnv): boolean {
  if (hitMobAt(state, pr.x, pr.y, pr.z, 'sling', env)) return true;
  for (const a of state.animals) {
    if (a.dead) continue;
    if (Math.hypot(a.x - pr.x, a.z - pr.z) < 1.6 && Math.abs(a.y + 0.6 - pr.y) < 1.8) {
      a.fear = Math.max(a.fear, STONE_FEAR);
      return true;
    }
  }
  return false;
}
