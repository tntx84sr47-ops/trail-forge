import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

/**
 * WORLD W26 guard for the W21 fix (shared/villages/sim.ts tickNpcNear stride clamp): in the day-by-day fast-forward
 * (1 s catch-up ticks) a builder overshot the 0.3 m wall spot for ever and most villages froze at their seed buildings.
 * With the clamp every village of every tested world keeps building. Without it this test fails (most villages stay
 * at 3–5 finished buildings out of 3–4 at the start).
 */
describe('W26 villages keep growing in a 20-day fast-forward', () => {
  for (const mapId of ['default', 'florida'] as const) {
    it(`${mapId}: every village gains at least 3 finished buildings (seeds 1, 3, 7, 11, 42)`, () => {
      for (const seed of [1, 3, 7, 11, 42]) {
        const g = createGame({ seed, ...(mapId === 'florida' ? { mapId } : {}) });
        const done = () => g.state.villages.map((v) => v.buildings.filter((b) => b.stage === 'done').length);
        const b0 = done();
        for (let d = 0; d < 20; d++) g.fastForward(1);
        const b1 = done();
        b1.forEach((n, i) => expect(n - b0[i]!, `${mapId} seed ${seed} ${g.state.villages[i]!.id}: ${b0[i]} -> ${n}`).toBeGreaterThanOrEqual(3));
      }
    }, 60_000);
  }
});
