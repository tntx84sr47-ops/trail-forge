/**
 * COMBAT K4 — herds keep their bodies apart: no deer standing inside another deer (the same rule creatures already
 * follow, separation.ts). Pure: it only moves wild animals (state.animals) apart; the fauna loop that walks them belongs
 * to WORLD (create-game.ts "fauna wander"), which calls `separateHerd` once per tick after it — one hook line in their
 * block (request: coord/HANDOFF.md 2026-12-07 COMBAT K4).
 *
 * - Land animals only: birds fly and fish swim (data/animals.json birdKinds / waterKinds); dead ones lie still.
 * - Each overlap pushes both sides half its depth; an animal's total per tick is capped at PUSH_SPEED (8 m/s, 0.4 m
 *   per 20 Hz tick) like creatures, so nothing jumps; order-independent (all pushes summed, then applied).
 * - Deterministic: array order, no randomness, nothing saved (positions are already saved animal state).
 */
import animals from '../../data/animals.json';
import type { AnimalState } from '../types.ts';
import { PUSH_SPEED } from './separation.ts';

/** Body radius (m) by kind; others DEFAULT_ANIMAL_R. A deer is ~0.45 m half-length seen from above. */
export const ANIMAL_R: Readonly<Record<string, number>> = {
  deer: 0.45,
  elk: 0.6,
  boar: 0.45,
  wolf: 0.4,
  bobcat: 0.3,
  fox: 0.25,
  raccoon: 0.25,
  opossum: 0.2,
  armadillo: 0.2,
  otter: 0.25,
  rabbit: 0.15,
  crocodile: 0.6,
  alligator: 0.6,
  gopher_tortoise: 0.2,
  peacock: 0.25,
};
export const DEFAULT_ANIMAL_R = 0.15;

const NO_BODY: ReadonlySet<string> = new Set([...(animals.birdKinds as string[]), ...(animals.waterKinds as string[])]);

/** K4 counters for the perf tooling (window.__tfB1.herd): ticks and pushes. Module memory, never saved. */
export const herdStats = { ticks: 0, pairs: 0 };

/** Pushes overlapping land animals apart. Call once per tick after the animals moved. */
export function separateHerd(list: AnimalState[], dt: number, heightAt?: (x: number, z: number) => number): void {
  herdStats.ticks++;
  const live = list.filter((a) => !a.dead && !NO_BODY.has(a.kind));
  if (live.length < 2) return;
  const max = PUSH_SPEED * dt;
  // every overlap adds half its depth to each side; then each animal's total is capped (nothing jumps)
  const shove = new Map<AnimalState, { x: number; z: number }>();
  const add = (a: AnimalState, x: number, z: number) => {
    const v = shove.get(a);
    if (v) {
      v.x += x;
      v.z += z;
    } else shove.set(a, { x, z });
  };
  for (let i = 0; i < live.length; i++) {
    const A = live[i]!;
    const ra = ANIMAL_R[A.kind] ?? DEFAULT_ANIMAL_R;
    for (let j = i + 1; j < live.length; j++) {
      const B = live[j]!;
      const want = ra + (ANIMAL_R[B.kind] ?? DEFAULT_ANIMAL_R);
      let dx = B.x - A.x;
      let dz = B.z - A.z;
      if (Math.abs(dx) >= want || Math.abs(dz) >= want) continue;
      let d = Math.hypot(dx, dz);
      if (d >= want) continue;
      const over = want - d;
      if (d < 1e-6) {
        // exactly on top of each other (a herd spawned on one spot): split along a direction from their order
        const a = (i * 7 + j * 3) * 0.7;
        dx = Math.cos(a);
        dz = Math.sin(a);
        d = 1;
      }
      const s = over / 2;
      add(A, (-dx / d) * s, (-dz / d) * s);
      add(B, (dx / d) * s, (dz / d) * s);
      herdStats.pairs++;
    }
  }
  const moved: AnimalState[] = [];
  for (const [a, v] of shove) {
    const len = Math.hypot(v.x, v.z);
    const k = len > max ? max / len : 1;
    a.x += v.x * k;
    a.z += v.z * k;
    moved.push(a);
  }
  if (heightAt) for (const a of moved) a.y = heightAt(a.x, a.z);
}
