import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { ANIMAL_LOD_M, animalResting } from '../shared/world/animal-lod.ts';

/** WORLD W30 (S-4baf90e): in v2, animals far from every player skip the wander step; near ones still wander. */
describe('W30 animal LOD (v2 host step)', () => {
  it('far animals rest, near animals wander, and a far one wakes when a player comes within range', () => {
    const g = createGame({ seed: 42, worldV: 2 });
    for (let i = 0; i < 5; i++) g.tick(0.05);
    const s = g.state;
    const p = s.player.position;
    const live = s.animals.filter((a) => !a.dead && !(a as { fear?: number }).fear);
    const far = live.find((a) => Math.hypot(a.x - p.x, a.z - p.z) > ANIMAL_LOD_M + 50)!;
    const near = live.find((a) => Math.hypot(a.x - p.x, a.z - p.z) < 120)!;
    expect(far).toBeTruthy();
    expect(near).toBeTruthy();
    const f0 = { x: far.x, z: far.z };
    const n0 = { x: near.x, z: near.z };
    for (let i = 0; i < 40; i++) g.tick(0.05);
    expect(far.x).toBe(f0.x);
    expect(far.z).toBe(f0.z);
    expect(Math.hypot(near.x - n0.x, near.z - n0.z)).toBeGreaterThan(0);
    // a player walks up: the animal wanders again
    p.x = far.x + 30;
    p.z = far.z;
    expect(animalResting(s, far, 2)).toBe(false);
    for (let i = 0; i < 40; i++) g.tick(0.05);
    expect(Math.hypot(far.x - f0.x, far.z - f0.z)).toBeGreaterThan(0);
  });

  it('v1 worlds are unchanged (never resting)', () => {
    const g = createGame({ seed: 42 });
    g.tick(0.05);
    const a = { x: g.state.player.position.x + 5000, z: 0 };
    expect(animalResting(g.state, a, 1)).toBe(false);
  });
});
