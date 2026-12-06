/**
 * B1 stage 2b C2 — Murk nests: the night mistlings come from them. A live member who stands next to a nest for
 * NEST_BURN_SEC with a light (the hand lantern at night, or any time within a lit spot) burns it: the nest is gone
 * for good, `nest:burn` goes to the quests through emitSignal (exactly once per nest), and it sends no more
 * mistlings. Unburnt nests near a member send one mist wisp every NEST_EVERY seconds at night (within caps).
 */
import type { GameState } from '../types.ts';
import { emitSignal } from '../quests.ts';
import { spawnProvider } from './spawn-provider.ts';
import { MAX_MOBS, ensureCombat, isNight, spawnMob, type CombatEnv, type Pl } from './mobs.ts';
import { wildSpawnId } from './grounded.ts';

export const NEST_BURN_SEC = 3;
export const NEST_TOUCH = 2.2;
export const NEST_EVERY = 20;
export interface NestRec {
  /** Burn progress (s); NEST_BURN_SEC = burnt. */
  b: number;
  /** Seconds since the last mistling. */
  s?: number;
}
type WithNests = ReturnType<typeof ensureCombat> & { nests?: Record<string, NestRec> };

export function nestRecords(state: GameState): Record<string, NestRec> {
  return ((ensureCombat(state) as WithNests).nests ??= {});
}
export const nestBurnt = (state: GameState, id: string) => (state.combat as WithNests | undefined)?.nests?.[id]?.b === NEST_BURN_SEC;

export function tickNests(state: GameState, dt: number, env: CombatEnv, awake: readonly Pl[]): void {
  const list = spawnProvider().nests(state);
  if (!list.length) return;
  const recs = nestRecords(state);
  const c = ensureCombat(state);
  const night = isNight(state);
  for (const n of list) {
    const r = (recs[n.id] ??= { b: 0 });
    if (r.b >= NEST_BURN_SEC) continue;
    const at = awake.filter((p) => Math.hypot(p.pos.x - n.x, p.pos.z - n.z) <= NEST_TOUCH);
    // Night: every member has a lantern. Day: the nest needs a fire nearby (a camp/campfire light source).
    if (at.length && night) {
      r.b = Math.min(NEST_BURN_SEC, r.b + dt);
      if (r.b >= NEST_BURN_SEC - 1e-9) {
        r.b = NEST_BURN_SEC;
        delete r.s;
        env.events.push({ type: 'mob', name: 'nest_burn', uid: n.id, mob: 'murk_nest', x: n.x, z: n.z, yaw: 0, pid: at[0]!.id });
        emitSignal(state, 'nest:burn', { events: env.events });
      }
      continue;
    }
    if (!at.length && r.b > 0) r.b = 0;
    if (!night || !awake.some((p) => Math.hypot(p.pos.x - n.x, p.pos.z - n.z) < 45)) continue;
    r.s = (r.s ?? 0) + dt;
    if (r.s < NEST_EVERY || c.mobs.length >= MAX_MOBS) continue;
    r.s = 0;
    const id = wildSpawnId(state, 'mist_wisp'); // CQ2b: a grounded world's nest sends a raccoon
    if (id) spawnMob(state, id, n.x + 1.5, n.z + 1.5, env);
  }
}
