/**
 * S-0c499a1 — in the gentle worlds (Family / Classic) an angry villager no longer chases the player forever: when the
 * player keeps CALM_FAR_M away for CALM_AFTER_S seconds, the villager calms down and walks home («Житель успокоился» /
 * "The villager calmed down"). The first time an angry villager reaches the player in a gentle world, a one-time line
 * says what to do («Житель сердится — отойди подальше, он успокоится»). Hardcore is unchanged (they keep chasing).
 * Called from create-game's hostile-villager branch every tick. Pure; memory in state.combat (vcalm, vtold).
 */
import type { GameEvent, GameState, NpcState } from '../types.ts';
import { ensureCombat } from './mobs.ts';
import { hardcoreRules } from './rules.ts';

export const CALM_FAR_M = 16;
export const CALM_AFTER_S = 4;
/** How close counts as "reached the player" for the one-time line. */
export const TOLD_NEAR_M = 2;
export const CALMED_KEY = 'toast.native_calmed';
export const WALK_AWAY_KEY = 'toast.native_walk_away';

/** Returns true when the villager calmed down this tick. */
export function villagerCalm(state: GameState, n: NpcState, dt: number, events: GameEvent[]): boolean {
  if (hardcoreRules(state) || !n.hostile) return false;
  const c = ensureCombat(state);
  const p = state.player.position;
  const d = Math.hypot(n.x - p.x, n.z - p.z);
  if (d <= TOLD_NEAR_M && !c.vtold) {
    c.vtold = 1;
    events.push({ type: 'toast', key: WALK_AWAY_KEY });
  }
  const calm = (c.vcalm ??= {});
  if (d < CALM_FAR_M) {
    delete calm[n.id];
    return false;
  }
  calm[n.id] = (calm[n.id] ?? 0) + dt;
  if (calm[n.id]! < CALM_AFTER_S) return false;
  delete calm[n.id];
  n.hostile = false;
  n.mood = 'idle';
  n.anim = 'walk';
  n.tx = n.homeX;
  n.tz = n.homeZ;
  events.push({ type: 'toast', key: CALMED_KEY });
  return true;
}
