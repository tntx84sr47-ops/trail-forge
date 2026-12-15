import { describe, expect, it } from 'vitest';
import { dropArt, dropCondition, gearSlot, goodsPieces, lieFlat, restYaw, TACK_LOOK } from '../client/src/world/drop-look-model.ts';
import { ITEMS } from '../shared/data.ts';
import { itemMax } from '../shared/repair.ts';

describe('GFX-19 things on the ground look like what they are (model)', () => {
  it('keeps the wood / stone / fiber piles; tools, gear, goods, arrows and tack get their own art', () => {
    expect(dropArt('wood')).toBe('pile');
    expect(dropArt('stone')).toBe('pile');
    expect(dropArt('fiber')).toBe('pile');
    expect(dropArt('axe')).toBe('tool');
    expect(dropArt('bow')).toBe('tool');
    expect(dropArt('meat')).toBe('tool'); // the held-item art (a cut of meat), not a cube
    expect(dropArt('canvas_coat')).toBe('gear');
    expect(dropArt('trail_boots')).toBe('gear');
    expect(dropArt('ingot')).toBe('goods');
    expect(dropArt('horseshoe')).toBe('goods');
    expect(dropArt('arrow')).toBe('bundle');
    expect(dropArt('crossbow_bolt')).toBe('bundle');
    expect(dropArt('saddle')).toBe('tack');
    expect(dropArt('no_such_item')).toBe('box');
  });

  it('no real item falls back to the old golden cube any more', () => {
    const cubes = Object.keys(ITEMS).filter((id) => dropArt(id) === 'box');
    expect(cubes).toEqual([]);
  });

  it('every tack entry is a real item, so the table cannot drift', () => {
    for (const id of Object.keys(TACK_LOOK)) expect(ITEMS).toHaveProperty(id);
  });

  it('gear lies by its slot: coats and trousers flat, hats / boots / gloves / bags standing; tools on their side', () => {
    expect(gearSlot('canvas_coat')).toBe('chest');
    expect(gearSlot('trail_boots')).toBe('feet');
    expect(gearSlot('axe')).toBeNull();
    expect(lieFlat('gear', 'chest')).toBe(true);
    expect(lieFlat('gear', 'legs')).toBe(true);
    expect(lieFlat('gear', 'head')).toBe(false);
    expect(lieFlat('gear', 'feet')).toBe(false);
    expect(lieFlat('tool', null)).toBe(true);
  });

  it('a unique item keeps its grade and wear; a plain pile has none; pieces by quantity; yaw stable per drop', () => {
    const max = itemMax('axe', 4);
    expect(dropCondition({ item: 'axe', row: { id: 'axe', qty: 1, uid: 'u', g: 4, dur: max / 4 } as never })).toEqual({ grade: 4, cond: expect.closeTo(0.25, 5) });
    expect(dropCondition({ item: 'axe', row: { id: 'axe', qty: 1, uid: 'u', g: 2 } as never })).toEqual({ grade: 2, cond: 1 });
    expect(dropCondition({ item: 'meat', row: undefined })).toBeNull();
    expect([1, 2, 3, 7, 8, 50].map(goodsPieces)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(restYaw('d1')).toBe(restYaw('d1'));
    expect(restYaw('d1')).not.toBe(restYaw('d2'));
    expect(restYaw('d1')).toBeGreaterThanOrEqual(0);
    expect(restYaw('d1')).toBeLessThan(Math.PI * 2);
  });
});
