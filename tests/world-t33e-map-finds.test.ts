/**
 * WORLD T-33 T33e — the map screen's find counts (shared/world/region-packs.ts findsByRegion / findsClaimed): per region
 * "n / N" adds up to the world's findCount, claimed finds are listed (and only those), v1 / Florida have none.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { findCount, findKey, findsByRegion, findsClaimed, regionFinds } from '../shared/world/region-packs.ts';

describe('T-33 T33e map finds', () => {
  it('per-region counts add up; claimed finds are exactly the claimed ones', () => {
    const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
    const c = createHeightContext(7, 'moontrail', 2);
    const all = regionFinds(c);
    const empty = findsByRegion(g.state, c);
    expect(Object.keys(empty).sort()).toEqual(['forest', 'lake', 'lighthouse', 'meadow', 'ridge']);
    expect(Object.values(empty).reduce((a, r) => a + r.total, 0)).toBe(all.length);
    expect(Object.values(empty).every((r) => r.found === 0)).toBe(true);
    expect(findsClaimed(g.state, c)).toEqual([]);
    const pick = [all.find((f) => f.region === 'forest')!, all.find((f) => f.region === 'meadow')!];
    g.state.discovered = [...(g.state.discovered ?? []), ...pick.map((f) => findKey(f.id)), 'poi:whatever'];
    const per = findsByRegion(g.state, c);
    expect(per.forest!.found).toBe(1);
    expect(per.meadow!.found).toBe(1);
    expect(per.lake!.found).toBe(0);
    const n = findCount(g.state, c);
    expect(Object.values(per).reduce((a, r) => a + r.found, 0)).toBe(n.found);
    expect(findsClaimed(g.state, c).map((f) => f.id).sort()).toEqual(pick.map((f) => f.id).sort());
  });

  it('v1 and Florida worlds have no find counts', () => {
    for (const opts of [{ seed: 7, worldV: 1, mapId: 'moontrail' }, { seed: 7, worldV: 2, mapId: 'florida' }]) {
      const g = createGame(opts as never);
      const c = createHeightContext(7, opts.mapId as never, 2);
      expect(findsByRegion(g.state, c)).toEqual({});
      expect(findsClaimed(g.state, c)).toEqual([]);
    }
  });
});
