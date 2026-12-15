import { describe, expect, it } from 'vitest';
import { gearConditions, gearKey, gearLook } from '../client/src/actors/gear-wear-model.ts';
import { DUST, RUST, tintHex } from '../client/src/actors/held-look-model.ts';
import { itemMax } from '../shared/repair.ts';
import type { GameState } from '../shared/types.ts';

describe('GFX-16 worn gear wear (model)', () => {
  it('reads each worn slot instance against the same itemMax the game wears', () => {
    const max = itemMax('canvas_coat', 2);
    const st = { equipment: { chest: 'canvas_coat', head: 'cloth_hat', feet: 'trail_boots' }, equipQ: { chest: { g: 2, dur: max / 5 }, head: { g: 0, dur: 0 } } } as unknown as GameState;
    const c = gearConditions(st);
    expect(c.map((x) => x.slot)).toEqual(['head', 'chest']); // boots have no instance → no look
    expect(c.find((x) => x.slot === 'chest')!.cond).toBeCloseTo(0.2, 2);
    expect(c.find((x) => x.slot === 'head')!.cond).toBe(0);
    expect(gearConditions({ equipment: undefined, equipQ: undefined } as unknown as GameState)).toEqual([]);
  });

  it('new and half-worn gear look the same; below half it fades, grimes and rusts; broken is the worst', () => {
    expect(gearLook(1)).toMatchObject({ fade: 0, grime: 0, rust: 0 });
    expect(gearLook(0.5)).toMatchObject({ fade: 0, grime: 0, rust: 0 });
    const w = gearLook(0.2), b = gearLook(0);
    expect(w.fade).toBeGreaterThan(0.1);
    expect(b.fade).toBeGreaterThan(w.fade);
    expect(b.grime).toBeGreaterThan(w.grime);
    expect(b.rust).toBe(1);
    // gear shows its grade through the art, never a grade tint or glint here
    expect(gearLook(1).metal).toEqual([1, 1, 1]);
    expect(gearLook(1).glowI).toBe(0);
  });

  it('a blue cloth turns dusty and darker when broken; the key bands by 20 %', () => {
    const blue = 0x3a5a8a;
    const b = gearLook(0);
    const broken = tintHex(tintHex(blue, [1, 1, 1], DUST, b.fade), [1, 1, 1], 0x2a1c12, b.grime);
    expect(broken).not.toBe(blue);
    expect(broken & 255).toBeLessThan(blue & 255); // less blue
    expect(tintHex(0x8d9196, [1, 1, 1], RUST, b.rust)).toBe(RUST);
    expect(gearKey('canvas_coat', 0.93)).toBe(gearKey('canvas_coat', 0.97));
    expect(gearKey('canvas_coat', 0.3)).not.toBe(gearKey('canvas_coat', 0.1));
  });
});
