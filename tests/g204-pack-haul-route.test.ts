/**
 * G204: haul trail-route endpoints + refresh gate for map-v2.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureMarket } from '../shared/market.ts';
import { haulRouteNeedsRefresh, packHaulRouteEnds } from '../shared/pack-dest-guide.ts';

describe('G204 pack haul route', () => {
  it('returns ends from player to locked dest; null without pack', () => {
    const g = createGame({ seed: 204, mapId: 'moontrail' });
    expect(packHaulRouteEnds(g.state)).toBeNull();
    const dest = g.state.villages[0]!;
    ensureMarket(g.state).packs[g.state.activeId] = {
      uid: 'K_g204',
      key: 'fiber',
      qty: 10,
      from: 'camp',
      to: dest.id,
      paid: 2,
      t0: 0,
    };
    g.state.player.position.x = dest.center.x - 100;
    g.state.player.position.z = dest.center.z + 40;
    const ends = packHaulRouteEnds(g.state)!;
    expect(ends.destId).toBe(dest.id);
    expect(ends.to).toEqual({ x: dest.center.x, z: dest.center.z });
    expect(ends.from.x).toBeCloseTo(g.state.player.position.x, 5);
  });

  it('refreshes when dest changes or player moves >15 m', () => {
    const ends = {
      from: { x: 0, z: 0 },
      to: { x: 100, z: 50 },
    };
    expect(haulRouteNeedsRefresh(null, ends)).toBe(true);
    const cached = { gx: 100, gz: 50, px: 0, pz: 0 };
    expect(haulRouteNeedsRefresh(cached, ends)).toBe(false);
    expect(haulRouteNeedsRefresh(cached, { ...ends, from: { x: 20, z: 0 } })).toBe(true);
    expect(haulRouteNeedsRefresh(cached, { ...ends, to: { x: 101, z: 50 } })).toBe(true);
  });
});
