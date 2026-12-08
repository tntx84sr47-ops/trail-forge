// S-5260b51: big beasts are heard walking (client/src/combat/heavy-steps.ts + motion.ts `foot`).
import { describe, it, expect } from 'vitest';
import { HEAVY_GAP, HEAVY_R, HeavySteps } from '../client/src/combat/heavy-steps.ts';
import { Motion } from '../client/src/combat/motion.ts';

const DT = 1 / 30;

describe('S-5260b51 heavy footfalls', () => {
  it('a walking mob reports footfalls; standing still none', () => {
    const m = new Motion();
    let feet = 0;
    for (let i = 0; i < 90; i++) if (m.step('w', 'mob', 'approach', 0, i * 0.1, 0, DT).foot) feet++; // 3 m/s for 3 s
    expect(feet).toBeGreaterThan(5);
    const s = new Motion();
    let still = 0;
    for (let i = 0; i < 60; i++) if (s.step('s', 'mob', 'idle', 0, 0, 0, DT).foot) still++;
    expect(still).toBe(0);
  });

  it('only boar / gator, only near, at most one per HEAVY_GAP for the whole pack', () => {
    const h = new HeavySteps();
    const me = { x: 0, z: 0 };
    expect(h.foot('touched_wolf', 1, 1, me)).toBe(false);
    expect(h.foot('touched_boar', HEAVY_R + 1, 0, me)).toBe(false);
    expect(h.foot('touched_boar', 3, 0, me)).toBe(true);
    expect(h.foot('touched_gator', 4, 0, me)).toBe(false); // too soon after the boar
    h.frame(HEAVY_GAP);
    expect(h.foot('touched_gator', 4, 0, me)).toBe(true);
    expect(h.drain()).toEqual([{ x: 3, z: 0 }, { x: 4, z: 0 }]);
    expect(h.drain()).toEqual([]);
  });
});
