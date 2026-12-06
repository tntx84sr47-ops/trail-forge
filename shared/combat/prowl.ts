/**
 * B1 K8b — Hardcore night prowl (COMBAT, claude5).
 *
 * Problem it fixes: the night Murk appears 25–40 m from a member (nightSpawn), but at night a mist wisp sees only
 * ~10 m and wanders 4 m around its home, so a member standing in the dark was never found: a 30-minute Hardcore soak on
 * the v2 world had 12 mobs out every night and not a single hit. The mobs.ts comment ("mistlings still come close —
 * build fires to be safe") describes the intended night.
 *
 * Rule (Hardcore only; Family and Classic keep the calm idle wander):
 * - Only the night spawn kinds (mist wisp, shadow leaper, murk swarm; in a grounded world their swaps raccoon, wolf,
 *   bat — CQ2b), not zone mobs, only at night, only while idle.
 * - The mob drifts toward the nearest awake, targetable member within PROWL_R, at PROWL_PACE × its walk speed,
 *   and its home moves with it (so the territory leash does not pull it back).
 * - It stops at the edge of fire light: where the light (fires, camp, villages, lit lanterns; not the hand lantern)
 *   reaches STOP_K × its lightFear, it waits. Campfires stay safe.
 * - Members standing inside fire light are not hunted at all (camp respawn spot, campfires, villages).
 * - It stops prowling once it is close (PROWL_NEAR m); the normal sight / hearing check takes over from there.
 * Deterministic: no RNG, positions and the tick only.
 */
import type { GameState } from '../types.ts';
import { isNight, lightAt, moveToward, type CombatEnv, type MobDef, type MobState, type Pl } from './mobs.ts';
import { gentle } from './rules.ts';
import { targetable } from './companions.ts';
import { GROUNDED_SWAP, isGrounded } from './grounded.ts';

export const PROWL_KINDS: ReadonlySet<string> = new Set(['mist_wisp', 'shadow_leaper', 'murk_swarm']);
/** CQ2b: in a grounded world the night spawner sends these instead (raccoon, wolf, bat); they prowl the same way. */
export const GROUNDED_PROWL_KINDS: ReadonlySet<string> = new Set(
  [...PROWL_KINDS].map((id) => GROUNDED_SWAP[id]).filter((id): id is string => !!id),
);
const prowls = (state: GameState, id: string): boolean => PROWL_KINDS.has(id) || (isGrounded(state) && GROUNDED_PROWL_KINDS.has(id));
export const PROWL_R = 60;
export const PROWL_NEAR = 6;
export const PROWL_PACE = 0.6;
export const STOP_K = 0.6;

type Light = { x: number; z: number; r: number; k?: number };

/** One idle step of the night prowl. Returns true when the mob moved (the caller skips its wander). */
export function prowlStep(
  state: GameState,
  m: MobState,
  def: MobDef,
  awake: Pl[],
  sources: Light[],
  dt: number,
  env: CombatEnv,
): boolean {
  if (gentle(state) || m.zone || !prowls(state, m.id) || !isNight(state)) return false;
  // Fire light only: the hand lantern (k < 1, centred on members) must not stop the approach.
  const fire = sources.filter((s) => (s.k ?? 1) >= 1);
  let best: Pl | null = null;
  let bd = PROWL_R;
  for (const p of awake) {
    // Members inside fire light (camp, campfires, villages) are not hunted: the respawn spot stays safe.
    if (!targetable(state, p.id) || lightAt(state, p.pos.x, p.pos.z, fire, false) > 0) continue;
    const d = Math.hypot(p.pos.x - m.x, p.pos.z - m.z);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  if (!best || bd <= PROWL_NEAR) return false;
  const step = Math.min(bd - PROWL_NEAR, def.walk * PROWL_PACE * dt);
  const nx = m.x + ((best.pos.x - m.x) / bd) * step;
  const nz = m.z + ((best.pos.z - m.z) / bd) * step;
  if (lightAt(state, nx, nz, fire, false) >= def.lightFear * STOP_K) return true; // waits at the light's edge
  moveToward(m, best.pos.x, best.pos.z, def.walk * PROWL_PACE, dt, env);
  m.home = { x: m.x, z: m.z };
  return true;
}
