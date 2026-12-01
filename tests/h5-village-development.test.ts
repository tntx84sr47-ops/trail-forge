import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

const TIERS = ['camp', 'hamlet', 'village', 'town'];
const done = (v: { buildings: { stage: string }[] }) => v.buildings.filter((b) => b.stage === 'done').length;
const foodDays = (v: { stock: { food?: number }; population: unknown[] }) =>
  (v.stock.food ?? 0) / Math.max(1, v.population.length * 0.22);

function snapshot(g: ReturnType<typeof createGame>) {
  return g.state.villages.map((v) => ({ id: v.id, done: done(v), tier: TIERS.indexOf(v.tier) }));
}

describe('H5 villages develop', () => {
  for (const seed of [1, 7, 42]) {
    for (const mode of ['single', 'daily'] as const) {
      it(`seed ${seed} (${mode}): 20 days → ≥2 new buildings avg, a tier-up, ≥3 days of food`, () => {
        const g = createGame({ seed });
        const before = snapshot(g);
        if (mode === 'single') g.fastForward(20);
        else for (let d = 0; d < 20; d++) g.fastForward(1);
        const after = snapshot(g);
        const gain = after.map((a, i) => a.done - before[i]!.done);
        const avg = gain.reduce((s, x) => s + x, 0) / gain.length;
        const tierUps = after.filter((a, i) => a.tier > before[i]!.tier).length;
        expect(avg, JSON.stringify({ before, after })).toBeGreaterThanOrEqual(2);
        expect(tierUps).toBeGreaterThanOrEqual(1);
        for (const v of g.state.villages) {
          expect(foodDays(v), `${v.id} food days`).toBeGreaterThanOrEqual(3);
        }
      });
    }

    it(`seed ${seed}: 40 days — nobody starves, stock never stuck at 0 food`, () => {
      const g = createGame({ seed });
      const starving: string[] = [];
      for (let d = 0; d < 40; d++) {
        g.fastForward(1);
        for (const v of g.state.villages) {
          if (v.foodDays < 1 && (v.stock.food ?? 0) <= 0.05) starving.push(`${v.id}@${d}`);
        }
      }
      expect(starving).toEqual([]);
      for (const v of g.state.villages) expect(foodDays(v)).toBeGreaterThanOrEqual(3);
    });
  }
});
