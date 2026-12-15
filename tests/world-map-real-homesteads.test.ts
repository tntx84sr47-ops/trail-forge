import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { homesFor, homesKey } from '../client/src/ui/panels/map-homesteads.ts';
import { homeEnv } from '../client/src/render/homesteads-env.ts';
import { homesteadLots, wallRuns } from '../client/src/render/homesteads-model.ts';

/** WORLD MAP-REAL-13: the map draws exactly the 3D homestead lots and walls (map-homesteads.ts has no three import). */
describe('MAP-REAL-13 village surroundings on the map', () => {
  for (const mapId of ['moontrail', 'florida'] as const) {
    it(`${mapId} seed 42: same lots and walls as the 3D layer, cached until a village grows`, () => {
      const st = createGame({ seed: 42, worldV: 2, mapId } as never).state;
      const h = homesFor(st);
      const env = homeEnv(st)!;
      const lots = homesteadLots(env, 42);
      expect(h.lots).toEqual(lots);
      expect(h.walls).toEqual(wallRuns(env, env.roads ?? [], lots));
      expect(h.lots.filter((l) => l.kind === 'garden').length).toBeGreaterThan(2);
      console.log(mapId, 'lots', h.lots.length, 'walls', h.walls.length);
      expect(homesFor(st)).toBe(h); // cached
      const k0 = homesKey(st);
      st.villages[0]!.buildings.push({ ...st.villages[0]!.buildings[0]! } as never);
      expect(homesKey(st)).not.toBe(k0); // a village grew: the map recomputes
    });
  }
  it('v1 worlds get nothing', () => {
    const st = createGame({ seed: 42 } as never).state;
    expect(homesFor(st).lots.length).toBe(0);
  });
});
