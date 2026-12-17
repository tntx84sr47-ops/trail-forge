import { describe, expect, it } from 'vitest';
import { itemMax } from '../shared/repair.ts';
import { STAND, standKey, standPieces } from '../client/src/world/gear-stand-model.ts';
import { HOME_RACK_OUT, homeRackSpot } from '../client/src/world/home-rack-model.ts';
import { WORN_GEAR_IDS } from '../client/src/actors/gear-worn-ids.ts';

const WORN = new Set<string>(WORN_GEAR_IDS);
const has = (id: string) => WORN.has(id);

describe('GFX-38 the armour stand at home', () => {
  it('one piece per slot from the crate: best grade, then best condition; tools and goods never', () => {
    const max = itemMax('hide_vest' as never, 1 as never, undefined as never);
    const p = standPieces(
      [
        { id: 'wood', qty: 20 },
        { id: 'axe', uid: 'a', qty: 1, g: 4 },
        { id: 'hide_vest', uid: 'v1', qty: 1, g: 1, dur: max / 2 },
        { id: 'canvas_coat', uid: 'v2', qty: 1, g: 0 },
        { id: 'cloth_hat', uid: 'h1', qty: 1, g: 0, dur: 0 },
        { id: 'trail_boots', uid: 'b1', qty: 1, g: 2 },
        { id: 'waxed_boots', uid: 'b2', qty: 1, g: 2, dur: 1 },
      ],
      has,
    );
    expect(p.map((x) => `${x.slot}:${x.id}`)).toEqual(['head:cloth_hat', 'chest:hide_vest', 'feet:trail_boots']);
    expect(p[0]).toMatchObject({ broken: true, cond: 0 });
    expect(p[1]).toMatchObject({ g: 1, cond: 0.5, broken: false });
    expect(standPieces([{ id: 'wood', qty: 3 }], has)).toEqual([]);
  });

  it('the key changes with the wear band; sockets sit at the hero body heights', () => {
    const a = standPieces([{ id: 'hide_vest', uid: 'v', qty: 1 }], has);
    const b = standPieces([{ id: 'hide_vest', uid: 'v', qty: 1, dur: 0 }], has);
    expect(standKey('c', a)).not.toBe(standKey('c', b));
    expect(STAND.hat[1]).toBeGreaterThan(STAND.vest[1]);
    expect(STAND.bootL[1]).toBeLessThan(STAND.gloveL[1]);
    expect(STAND.gloveL[0]).toBe(-STAND.gloveR[0]);
  });

  it('the stand takes another side of the crate than the tool rack', () => {
    const crate = { uid: 'c', x: 0, z: 0, rot: 0 };
    const rack = homeRackSpot(crate, [crate]);
    const stand = homeRackSpot(crate, [crate], [rack]);
    expect(Math.hypot(stand.x - rack.x, stand.z - rack.z)).toBeGreaterThan(HOME_RACK_OUT);
  });
});
