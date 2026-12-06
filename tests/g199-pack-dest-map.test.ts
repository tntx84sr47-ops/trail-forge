/**
 * G199: pack destination world point for the map-v2 haul marker.
 */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { ensureMarket } from '../shared/market.ts';
import { packDestMapPoint } from '../shared/pack-dest-guide.ts';

describe('G199 pack dest map point', () => {
  it('is null without a locked pack dest; matches village center when set', () => {
    const g = createGame({ seed: 199, mapId: 'moontrail' });
    expect(packDestMapPoint(g.state)).toBeNull();
    const dest = g.state.villages[1] ?? g.state.villages[0]!;
    ensureMarket(g.state).packs[g.state.activeId] = {
      uid: 'K_g199',
      key: 'wood',
      qty: 10,
      from: 'camp',
      to: dest.id,
      paid: 3,
      t0: 0,
    };
    const pt = packDestMapPoint(g.state)!;
    expect(pt).toEqual({ x: dest.center.x, z: dest.center.z, to: dest.id });
  });
});
