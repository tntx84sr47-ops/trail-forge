/**
 * B1 K8 — mob behaviour depth on top of the mode machine in mobs.ts (perception, telegraphs, tactics stay there):
 *
 * - Packs: mobs spawned together share `k.pk` (pack id) and `k.pn` (size at spawn). When one member notices a player,
 *   packmates within ALERT_R that are idle notice the same player (a pack hunts together; the Murk drifts in together).
 * - Pack break: when half of a pack is calmed / defeated / gone, the rest regroup — they drop the target, run back to
 *   their home and ignore players for REGROUP_SEC (Family and Hardcore alike: it reads as "the pack lost its nerve").
 * - Territory: a mob chasing farther than LEASH from its home gives up and walks back (no endless chases across the map).
 *   Idle mobs that ended up away from home walk back before wandering.
 * - Predator vs prey: touched beasts and the Murk scare land animals within PREY_R (they bolt away), so a wolf pack
 *   empties a meadow of deer. Mob-vs-mob fights stay out (none exist in the game yet).
 * Day / night spawn tables per region come from data/mobs.json `zones` via the spawn provider (spawner.ts, C2).
 * Cost: O(mobs × pack) per notice / finish, O(predators × animals) per tick with a square-distance pre-check;
 * benchmarked in tests/b1-ecology.test.ts (60 mobs).
 */
import type { AnimalState, GameState } from '../types.ts';
import animalsJson from '../../data/animals.json';
import type { MobState, MobDef, CombatEnv } from './mobs.ts';

export const ALERT_R = 14;
export const BREAK_SHARE = 0.5;
export const REGROUP_SEC = 6;
export const LEASH = 45;
export const HOME_R = 8;
export const PREY_R = 16;

const A = animalsJson as unknown as { crocKinds: string[]; birdKinds: string[]; waterKinds: string[] };
const NOT_PREY = new Set([...A.crocKinds, ...A.birdKinds, ...A.waterKinds]);

const num = (m: MobState, key: string) => (typeof m.k?.[key] === 'number' ? (m.k![key] as number) : 0);
const live = (m: MobState) => m.mode !== 'calmed' && m.mode !== 'dissolve' && m.mode !== 'flee';

/** Tag a group spawned together as one pack (spawner / night spawn). */
export function tagPack(group: MobState[]): void {
  if (group.length < 2) return;
  const pk = group[0]!.uid;
  for (const m of group) m.k = { ...(m.k ?? {}), pk, pn: group.length };
}

const packOf = (m: MobState): string | null => (typeof m.k?.pk === 'string' ? (m.k.pk as string) : null);

/** Is the mob regrouping (ignores players, heads home)? */
export const regrouping = (m: MobState): boolean => num(m, 'rg') > 0;

/** One member noticed `target`: idle packmates within ALERT_R notice it too. Returns how many joined. */
export function alertPack(mobs: readonly MobState[], m: MobState, target: string, env: CombatEnv, notice: (o: MobState) => void): number {
  const pk = packOf(m);
  if (!pk) return 0;
  let n = 0;
  const r2 = ALERT_R * ALERT_R;
  for (const o of mobs) {
    if (o === m || o.mode !== 'idle' || packOf(o) !== pk || regrouping(o)) continue;
    const dx = o.x - m.x;
    const dz = o.z - m.z;
    if (dx * dx + dz * dz > r2) continue;
    o.target = target;
    notice(o);
    env.events.push({ type: 'mob', name: 'notice', uid: o.uid, mob: o.id, x: o.x, z: o.z, yaw: o.yaw });
    n++;
  }
  return n;
}

/** A pack member was finished (calmed / defeated / ran off): if half the pack is down, the rest regroup at home. */
export function packLoss(mobs: readonly MobState[], m: MobState, idle: (o: MobState) => void): number {
  const pk = packOf(m);
  if (!pk) return 0;
  const size = Math.max(2, num(m, 'pn'));
  const rest = mobs.filter((o) => o !== m && packOf(o) === pk && live(o));
  if (rest.length > size * (1 - BREAK_SHARE)) return 0;
  for (const o of rest) startRegroup(o, idle);
  return rest.length;
}

function startRegroup(o: MobState, idle: (o: MobState) => void): void {
  o.target = null;
  o.k = { ...(o.k ?? {}), rg: REGROUP_SEC };
  if (o.mode !== 'stagger' && o.mode !== 'sleep') idle(o);
}

/** Approach step guard: past the leash the mob gives up (returns true: the caller stops the chase). */
export function overLeash(m: MobState, idle: (o: MobState) => void): boolean {
  if (m.k?.dg) return false; // dungeon rooms keep their own walls
  const dx = m.x - m.home.x;
  const dz = m.z - m.home.z;
  if (dx * dx + dz * dz <= LEASH * LEASH) return false;
  startRegroup(m, idle);
  return true;
}

/**
 * Idle step: regroup timer, walk home when away. Returns true when the mob is busy going home (the caller skips
 * noticing and wandering this tick).
 */
export function homeStep(m: MobState, def: MobDef, dt: number, move: (x: number, z: number, speed: number) => void): boolean {
  const rg = num(m, 'rg');
  if (rg > 0) {
    m.k!.rg = Math.max(0, rg - dt);
    if (!m.k!.rg) delete m.k!.rg;
  }
  const dx = m.home.x - m.x;
  const dz = m.home.z - m.z;
  const far = dx * dx + dz * dz > HOME_R * HOME_R;
  if (far) move(m.home.x, m.home.z, rg > 0 ? def.run : def.walk);
  return rg > 0 || far;
}

const isPredator = (def: MobDef | undefined): boolean => !!def && (def.kind === 'touched' || def.kind === 'murk');

/** Predators make land animals within PREY_R bolt away from them. Returns how many animals were scared. */
export function scarePrey(state: GameState, mobs: readonly MobState[], defs: Record<string, MobDef>): number {
  const animals = state.animals as AnimalState[] | undefined;
  if (!animals?.length) return 0;
  let n = 0;
  const r2 = PREY_R * PREY_R;
  for (const m of mobs) {
    if (!live(m) || !isPredator(defs[m.id])) continue;
    for (const a of animals) {
      if (a.dead || NOT_PREY.has(a.kind)) continue;
      const dx = a.x - m.x;
      const dz = a.z - m.z;
      if (dx * dx + dz * dz > r2) continue;
      a.fear = Math.max(a.fear, 2.5);
      a.yaw = Math.atan2(dx, dz); // away from the predator
      a.anim = 'run';
      n++;
    }
  }
  return n;
}
