/**
 * WORLD WQ4 A9 — travellerPartners: each traveller's nearest other traveller within r m (null when alone);
 * and on the real roads travellers do pass each other now and then over a day.
 */
import { describe, expect, it } from 'vitest';
import { createHeightContext } from '../shared/terrain.ts';
import { travellerPartners, travellersAt, type TravellerPose } from '../shared/world/travellers.ts';

const P = (id: string, x: number, z: number): TravellerPose => ({ id, x, z, yaw: 0, clip: 'walk', at: null, lift: 0 });

describe('WQ4 A9 travellers passing', () => {
  it('nearest within r, null when alone', () => {
    const ps = [P('a', 0, 0), P('b', 3, 0), P('c', 100, 0), P('d', 2.5, 1)];
    const r = travellerPartners(ps, 4);
    expect(r[0]?.id).toBe('d');
    expect(r[3]?.id).toBe('b'); // d is 1.1 m from b, 2.7 m from a
    expect(r[1]?.id).toBe('d');
    expect(r[2]).toBeNull();
    expect(travellerPartners([P('x', 0, 0)])).toEqual([null]);
  });

  it('on the real roads they meet now and then', () => {
    const c = createHeightContext(7, 'moontrail', 2);
    let meets = 0;
    for (let t = 0; t < 6000; t += 2) if (travellerPartners(travellersAt(c, t)).some(Boolean)) meets++;
    expect(meets).toBeGreaterThan(0);
  });
});
