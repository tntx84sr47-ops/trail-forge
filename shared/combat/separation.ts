/**
 * CQ2 locomotion (COMBAT): creatures no longer walk into one another or through tree trunks.
 * A probe (4 wolves chasing for 30 s, solo) found 6.5 % of wolf-pair samples closer than 0.6 m in Family, down to 0.01 m
 * (two wolves drawn inside each other), and wolves standing in trunks. Fix: one pass after every mob has moved
 * (tickMobs), the separation rule of steering libraries (Yuka SeparationBehavior, read, not adopted — our mobs are not
 * Yuka vehicles):
 *  - two ground creatures closer than the sum of their body radii are pushed apart along the line between them;
 *  - a creature that is winding up, striking or sleeping stays planted when the other one can yield (two planted ones
 *    share the push). Telegraphed areas are anchored at `m.aim`, not at the body, so they never move;
 *  - any creature inside a standing tree trunk is pushed out of it;
 *  - pushes are capped at PUSH_SPEED m/s (0.4 m per tick), so nothing teleports; flyers (wisp, raven, bat, swarm) and swimmers are exempt.
 * Deterministic: array order, no randomness.
 */
import type { GameState } from '../types.ts';
import { nearResources } from '../world/resource-index.ts';
import type { CombatEnv, MobState } from './mobs.ts';

/** Body radius (m) of each ground creature; others not listed use DEFAULT_R. */
export const BODY_R: Readonly<Record<string, number>> = {
  touched_wolf: 0.45,
  touched_boar: 0.5,
  touched_raccoon: 0.3,
  touched_gator: 0.6,
  shadow_leaper: 0.4,
  light_eater: 0.5,
  murk_slug: 0.35,
  murk_guardian: 0.8,
  ore_beetle: 0.3,
  murk_mole: 0.3,
  harvestman_spider: 0.35,
};
export const DEFAULT_R = 0.38; // crew: a person
/** Fly or swim: overlap is how they move (flocks, schools). */
export const NO_BODY: ReadonlySet<string> = new Set(['mist_wisp', 'touched_raven', 'cave_bat', 'murk_swarm', 'touched_pike', 'touched_eel']);
export const TRUNK_R = 0.35;
export const PUSH_SPEED = 8; // ≥ the fastest ground run (boar, drover 7 m/s): two creatures running at one spot cannot out-walk the push
const PLANTED: ReadonlySet<string> = new Set(['telegraph', 'attack', 'sleep']);

const radius = (m: MobState) => BODY_R[m.id] ?? DEFAULT_R;

export function separateMobs(state: GameState, mobs: MobState[], dt: number, env: CombatEnv): void {
  const max = PUSH_SPEED * dt;
  const live = mobs.filter((m) => m.mode !== 'dissolve' && !NO_BODY.has(m.id));
  if (!live.length) return;
  const moved = new Set<MobState>();
  for (let a = 0; a < live.length; a++) {
    const A = live[a]!;
    for (let b = a + 1; b < live.length; b++) {
      const B = live[b]!;
      let dx = B.x - A.x;
      let dz = B.z - A.z;
      const want = radius(A) + radius(B);
      if (Math.abs(dx) >= want || Math.abs(dz) >= want) continue;
      let d = Math.hypot(dx, dz);
      if (d >= want) continue;
      const over = want - d;
      if (d < 1e-6) {
        // exactly on top of each other: split along a fixed direction from their order (deterministic)
        dx = 1;
        dz = 0;
        d = 1;
      }
      push(A, B, dx, dz, d, over, max, moved);
    }
  }
  // out of standing trunks
  const res = state.resources ?? [];
  for (const m of live) {
    const r = radius(m) + TRUNK_R;
    for (const t of nearResources(res, m.x, m.z, r)) {
      if (t.kind !== 'tree' || t.hp <= 0) continue;
      const dx = m.x - t.x;
      const dz = m.z - t.z;
      const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      const k = Math.min(max, r - d) / (d || 1);
      m.x += (d ? dx : 1) * k;
      m.z += (d ? dz : 0) * k;
      moved.add(m);
    }
  }
  for (const m of moved) m.y = env.heightAt(m.x, m.z);
}

function push(A: MobState, B: MobState, dx: number, dz: number, d: number, over: number, max: number, moved: Set<MobState>): void {
  const aFixed = PLANTED.has(A.mode);
  const bFixed = PLANTED.has(B.mode);
  const shareA = aFixed === bFixed ? 0.5 : aFixed ? 0 : 1;
  const shareB = 1 - shareA;
  const ux = dx / d;
  const uz = dz / d;
  const sa = Math.min(max, over * shareA);
  const sb = Math.min(max, over * shareB);
  if (sa > 0) {
    A.x -= ux * sa;
    A.z -= uz * sa;
    moved.add(A);
  }
  if (sb > 0) {
    B.x += ux * sb;
    B.z += uz * sb;
    moved.add(B);
  }
}
