import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { BALANCE } from '../shared/balance.ts';
import { waterAt } from '../shared/world/water.ts';
import { HEAD_OVER_Y, inWarmPool, preAirStep, riverBreath } from '../shared/world/warm-pool.ts';

/** W60 (S-6729546): the swimming hole is warm water — no breath bar there in gentle worlds; river air by the river surface. */
const SWIM = BALANCE.swim.swimDepth;

function atPool(seed: number, hardcore: boolean) {
  const g = createGame({ seed, worldV: 2 } as never);
  if (hardcore) g.state.parental.hardcoreUnlocked = true;
  const c = createHeightContext(seed, 'moontrail', 2);
  const pool = c.world2!.pool!;
  const pl = g.state.player;
  pl.position.x = pool.x;
  pl.position.z = pool.z;
  pl.position.y = waterAt(c, pool.x, pool.z, SWIM).surface;
  return { g, c, pool, pl };
}

function run(g: ReturnType<typeof createGame>, steps: number, keys: string[], low: { b: number }) {
  for (let s = 0; s < steps; s++) {
    g.step();
    for (const e of g.drainEvents()) if (e.type === 'toast') keys.push((e as { key: string }).key);
    low.b = Math.min(low.b, g.state.vitals.breath ?? 99);
  }
}

describe('W60 warm swimming hole', () => {
  it('riverBreath / preAirStep: the air step (lake-level test) ends at the wanted value', () => {
    expect(riverBreath(10, 20, 3, 2, 0.05, 6, true)).toBe(20); // warm: full
    expect(riverBreath(10, 20, 1, 2, 0.5, 6, false)).toBeCloseTo(9.5); // head under the river surface
    expect(riverBreath(10, 20, 3, 2, 0.5, 6, false)).toBeCloseTo(13); // head out: regen
    // the air step: under (lake test) → max(0, x - dt); not under → min(max, x + regen·dt)
    const dt = 0.05;
    const under = preAirStep(12, 3, 4.4, dt, 6);
    expect(Math.max(0, under - dt)).toBeCloseTo(12);
    const over = preAirStep(12, 5, 4.4, dt, 6);
    expect(Math.min(20, over + 6 * dt)).toBeCloseTo(12);
    expect(inWarmPool({ river: 'r', x: 0, z: 0, r: 7, depth: 1.7 }, 3, 3)).toBe(true);
    expect(inWarmPool({ river: 'r', x: 0, z: 0, r: 7, depth: 1.7 }, 6, 6)).toBe(false);
    expect(inWarmPool(null, 0, 0)).toBe(false);
  });

  for (const seed of [7, 42]) {
    it(`seed ${seed}: the pool lies below the lake surface (why the old lake-level test spent air there)`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const pool = c.world2!.pool!;
      const surface = waterAt(c, pool.x, pool.z, SWIM).surface;
      expect(surface + 0.25 + HEAD_OVER_Y).toBeLessThan(c.waterLevel); // even at the top of the swim clamp
    });

    it(`seed ${seed}: gentle world — a minute in the pool, ducking too: air stays full, one warm toast, no rescue`, () => {
      const { g, pl } = atPool(seed, false);
      const keys: string[] = [];
      const low = { b: 99 };
      run(g, 20 * 30, keys, low);
      g.command({ type: 'crouch', on: true }); // duck under
      run(g, 20 * 30, keys, low);
      expect(pl.swimming).toBe(true);
      expect(keys).not.toContain('toast.bank_rescue');
      expect(keys.filter((k) => k === 'toast.warm_pool')).toHaveLength(1);
      expect(low.b).toBeGreaterThanOrEqual((g.state.vitals.maxBreath ?? 20) - 0.05); // the HUD shows the bar below max − 0.05
    });

    it(`seed ${seed}: hardcore — floating on top keeps the air, ducking spends it`, () => {
      const { g, pl } = atPool(seed, true);
      const keys: string[] = [];
      const low = { b: 99 };
      run(g, 20 * 30, keys, low);
      expect(pl.swimming).toBe(true);
      expect(keys).not.toContain('toast.warm_pool');
      expect(low.b).toBeGreaterThanOrEqual((g.state.vitals.maxBreath ?? 20) - 0.05);
      g.command({ type: 'crouch', on: true });
      const before = g.state.vitals.breath!;
      run(g, 20 * 3, keys, low);
      const surface = waterAt(createHeightContext(seed, 'moontrail', 2), pl.position.x, pl.position.z, SWIM).surface;
      expect(pl.position.y + HEAD_OVER_Y).toBeLessThan(surface); // ducked under
      expect(g.state.vitals.breath!).toBeLessThan(before - 2);
    });
  }
});
