import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { FERRY, ferryAt, pierTimes, piers } from '../shared/world/docks.ts';

/** W38 (S-3ca8d7b): the map's "⛴ in N s / now" at each pier agrees with where the ferry really is. */
describe('W38 pierTimes', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: 'now' exactly while the ferry waits at that pier; otherwise the wait counts down to its arrival`, () => {
      const g = createGame({ seed: 7, worldV } as any);
      const c = createHeightContext(7, g.state.mapId, worldV);
      const pp = piers(g.state, c)!;
      expect(pp).toBeTruthy();
      for (let t = 0; t < 400; t += 3.7) {
        const pos = ferryAt(pp, t);
        const m = pierTimes(pp, t);
        expect(m.map((q) => q.id)).toEqual(['lakeside', 'landing']);
        for (const q of m) {
          if (pos.at === q.id) expect(q.eta).toBe(0);
          else {
            expect(q.eta).toBeGreaterThan(0);
            // after eta seconds the ferry is (just) waiting there
            expect(ferryAt(pp, t + q.eta).at).toBe(q.id);
          }
        }
      }
      expect(FERRY.waitSec).toBeGreaterThan(0);
    });
  }
});
