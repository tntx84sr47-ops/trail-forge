/**
 * STORY-SUBS L2 / D-2 (owner idea 18): the villager who speaks a quest line walks up to ~3 m from the hero and stands still
 * while the subtitle plays, then goes back to work. Shared + deterministic: a countdown in sim seconds (`NpcState.hold`),
 * no wall clock. The client asks with `{type:'npcHold', id, seconds}`; villages/sim.ts calls `npcHoldStep` per near tick.
 * Imports types and shop-keeper only (no cycle with villages/sim.ts).
 */
import type { GameState, NpcState } from './types.ts';
import { isKeeper } from './shop-keeper.ts';

/** How close (m) the speaker stands to the hero. */
export const HOLD_STAND_M = 3;
/** The longest hold one command can ask for (s): a stuck or missing release never freezes a villager for good. */
export const HOLD_MAX_S = 30;

/** `npcHold` command: true when the villager took it. Hostile, knocked-out, hired, child and shopkeeper villagers never hold.
 *  `seconds <= 0` releases a held villager at the next tick (the line ended early or the scene was skipped). */
export function npcHoldCommand(state: GameState, id: string, seconds: number): boolean {
  const n = state.npcs?.find((x) => x.id === id);
  if (!n || !Number.isFinite(seconds)) return false;
  if (seconds <= 0) {
    if (n.hold === undefined) return false;
    n.hold = 1e-6;
    return true;
  }
  if (n.hostile || n.knockedOutT > 0 || n.hiredT > 0 || n.role === 'child' || n.profession === 'child' || isKeeper(n)) return false;
  n.hold = Math.min(HOLD_MAX_S, seconds);
  return true;
}

/**
 * One near tick of a held villager (call only when `n.hold !== undefined`).
 *  'stand' = within reach of the hero, facing them: the caller returns;
 *  'walk'  = target set 3 m from the hero, the caller's normal walking code takes the step;
 *  'done'  = released: idle with no errand, the council gives the next one (back to work).
 */
export function npcHoldStep(n: NpcState, state: GameState, dt: number): 'stand' | 'walk' | 'done' {
  const left = (n.hold ?? 0) - dt;
  if (!(left > 0)) {
    n.hold = undefined;
    n.taskKind = 'idle';
    n.taskTargetId = null;
    n.workT = 0;
    n.tx = n.x;
    n.tz = n.z;
    return 'done';
  }
  n.hold = left;
  n.taskKind = 'idle';
  n.taskTargetId = null;
  n.workT = 0;
  const p = state.player.position;
  const dx = n.x - p.x;
  const dz = n.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d <= HOLD_STAND_M + 0.7) { // the walking code stops 0.6 m short of its target: 3.6 m counts as arrived
    n.tx = n.x;
    n.tz = n.z;
    n.yaw = Math.atan2(-dx, -dz);
    n.anim = 'idle';
    return 'stand';
  }
  const k = HOLD_STAND_M / d;
  n.tx = p.x + dx * k;
  n.tz = p.z + dz * k;
  return 'walk';
}
