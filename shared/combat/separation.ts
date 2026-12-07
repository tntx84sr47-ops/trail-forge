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
 *  - people (online members, Jacqueline while the AI walks her and, K4, the pet) are solid bodies a creature yields to: it is
 *    pushed out of them, they are never pushed (players move on their own phones);
 *  - creature-vs-creature pushes are capped at PUSH_SPEED m/s (0.4 m per tick), so nothing teleports; out of a person
 *    or a trunk is never capped (at most the two radii: a charge stops at the body, not inside it); flyers (wisp, raven, bat, swarm) and swimmers are exempt.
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
/** Body radius of a person (adult hero; Jacqueline / a child are a bit smaller). */
export const PERSON_R = 0.35;
/** K4: the pet (Luna the dog, Bagel) is a solid body too: creatures walk round it, a charge stops at it. */
export const PET_R = 0.3;
export const CHILD_R = 0.28;
export interface SolidBody {
  x: number;
  z: number;
  r: number;
}
export const PUSH_SPEED = 8; // ≥ the fastest ground run (boar, drover 7 m/s): two creatures running at one spot cannot out-walk the push
const PLANTED: ReadonlySet<string> = new Set(['telegraph', 'attack', 'sleep']);

const radius = (m: MobState) => BODY_R[m.id] ?? DEFAULT_R;

/**
 * K4: running counters for the perf tooling (window.__tfB1.sep): ticks, creature↔creature pushes, push-outs of a
 * person / pet and of a trunk (counts only: combat code reads no clock). Module memory, never saved or sent.
 */
export const sepStats = { ticks: 0, pairs: 0, people: 0, trunks: 0 };

export function separateMobs(state: GameState, mobs: MobState[], dt: number, env: CombatEnv, people: readonly SolidBody[] = []): void {
  sepStats.ticks++;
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
      sepStats.pairs++;
    }
  }
  // out of people (they never move for a creature)
  if (people.length)
    for (const m of live)
      if (outOfPeople(m, radius(m), people)) {
        moved.add(m);
        sepStats.people++;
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
      const k = (r - d) / (d || 1); // a trunk is as solid as a person
      m.x += (d ? dx : 1) * k;
      m.z += (d ? dz : 0) * k;
      moved.add(m);
      sepStats.trunks++;
    }
  }
  for (const m of moved) m.y = env.heightAt(m.x, m.z);
}

/** A body overlaps `b` when closer than the two radii. */
const inside = (m: MobState, rm: number, b: SolidBody) => {
  const r = rm + b.r;
  const dx = m.x - b.x;
  const dz = m.z - b.z;
  return Math.abs(dx) < r && Math.abs(dz) < r && Math.hypot(dx, dz) < r - 1e-9;
};

/**
 * Moves a creature out of every person it stands in. Up to 4 rounds of one-at-a-time push-outs (enough when there is
 * room); a creature wedged in a gap narrower than its body (between Dad and Jacqueline) is then put outside the whole
 * group, along the line from the group's centre through the creature. No cap: a charge stops at the body, not inside it.
 */
function outOfPeople(m: MobState, rm: number, people: readonly SolidBody[]): boolean {
  let any = false;
  for (let round = 0; round < 4; round++) {
    let hit = false;
    for (const b of people) {
      if (!inside(m, rm, b)) continue;
      const r = rm + b.r;
      const dx = m.x - b.x;
      const dz = m.z - b.z;
      const d = Math.hypot(dx, dz);
      const k = (r - d) / (d || 1);
      m.x += (d ? dx : 1) * k;
      m.z += (d ? dz : 0) * k;
      hit = any = true;
    }
    if (!hit) return any;
  }
  const near = people.filter((b) => inside(m, rm, b));
  if (!near.length) return any;
  let cx = 0;
  let cz = 0;
  for (const b of near) {
    cx += b.x / near.length;
    cz += b.z / near.length;
  }
  let ux = m.x - cx;
  let uz = m.z - cz;
  const ul = Math.hypot(ux, uz);
  if (ul < 1e-6) {
    ux = 1;
    uz = 0;
  } else {
    ux /= ul;
    uz /= ul;
  }
  // walk out along u until clear of every person (each body solved exactly on the ray; twice covers a newly met one)
  for (let pass = 0; pass < 2; pass++) {
    let t = 0;
    for (const b of people) {
      const r = rm + b.r;
      const ox = m.x - b.x;
      const oz = m.z - b.z;
      const dot = ox * ux + oz * uz;
      const c = ox * ox + oz * oz - r * r;
      if (c >= 0) continue;
      t = Math.max(t, -dot + Math.sqrt(dot * dot - c) + 1e-6);
    }
    if (!t) break;
    m.x += ux * t;
    m.z += uz * t;
  }
  return true;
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
