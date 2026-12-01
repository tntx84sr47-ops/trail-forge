import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

const KEYS = ['wood', 'stone', 'fiber', 'food'] as const;

describe('F6 village economy 20-day balance', () => {
  for (const seed of [1, 7, 42]) {
    it(`seed ${seed}: ≥2 villages grow, none <70% pop, no key resource at 0 >3 days`, () => {
      const g = createGame({ seed });
      const startPop = Object.fromEntries(g.state.villages.map((v) => [v.id, v.population.length]));
      const zeroDays: Record<string, Partial<Record<(typeof KEYS)[number], number>>> = {};
      for (const v of g.state.villages) {
        zeroDays[v.id] = { wood: 0, stone: 0, fiber: 0, food: 0 };
      }

      // Sample each game-day while fast-forwarding
      for (let day = 0; day < 20; day++) {
        g.fastForward(1);
        for (const v of g.state.villages) {
          for (const k of KEYS) {
            if ((v.stock[k] ?? 0) <= 0.05) {
              zeroDays[v.id]![k] = (zeroDays[v.id]![k] ?? 0) + 1;
            }
          }
        }
      }

      const end = g.state.villages.map((v) => ({
        id: v.id,
        start: startPop[v.id]!,
        end: v.population.length,
        grew: v.population.length > startPop[v.id]!,
        ratio: v.population.length / Math.max(1, startPop[v.id]!),
        wood: v.stock.wood,
        food: v.stock.food,
      }));

      const grew = end.filter((e) => e.grew).length;
      expect(grew, JSON.stringify(end)).toBeGreaterThanOrEqual(2);
      for (const e of end) {
        expect(e.ratio, `${e.id} popped below 70%`).toBeGreaterThanOrEqual(0.7);
      }
      for (const v of g.state.villages) {
        for (const k of KEYS) {
          expect(zeroDays[v.id]![k] ?? 0, `${v.id}.${k} zero-days`).toBeLessThanOrEqual(3);
        }
      }
    });
  }
});
