import { describe, expect, it } from 'vitest';
import { boardLamp, glowAt, lampsKey, slateLamp, stallLamp, tableLamp, DAWN, DUSK, FADE } from '../client/src/world/trade-lights-model.ts';
import { AWNING } from '../client/src/world/shop-awning-model.ts';
import { BOARD } from '../client/src/world/order-board-model.ts';
import { SLATE } from '../client/src/world/price-slate-model.ts';
import { TABLE } from '../client/src/world/hub-stall-model.ts';
import { isNight } from '../client/src/render/lantern-lights-pure.ts';

describe('GFX-35 trade lights at night', () => {
  it('dark by day, lit at night, fading through dusk and dawn; agrees with the lamp posts away from the twilight', () => {
    expect(glowAt(0.5)).toBe(0);
    expect(glowAt(0.0)).toBe(1);
    expect(glowAt(0.9)).toBe(1);
    expect(glowAt(DUSK)).toBeCloseTo(0.5);
    expect(glowAt(DAWN)).toBeCloseTo(0.5);
    expect(glowAt(DUSK - FADE)).toBe(0);
    expect(glowAt(DAWN + FADE)).toBe(0);
    for (let t = 0; t < 1; t += 0.01) {
      if (Math.abs(t - DUSK) < FADE + 1e-9 || Math.abs(t - DAWN) < FADE + 1e-9) continue;
      expect(glowAt(t) > 0).toBe(isNight(t));
    }
    expect(glowAt(1.9)).toBe(glowAt(0.9));
  });

  it('every lantern hangs where its place is: under the awning, behind the table, under the board roof, beside the slate', () => {
    for (const a of AWNING) {
      const l = stallLamp(a.front, a.d);
      expect(l.y).toBeLessThan(a.front);
      expect(l.y).toBeGreaterThan(1.3); // above a child's head
      expect(Math.abs(l.z)).toBeLessThan(a.d / 2);
    }
    expect(tableLamp(TABLE.d).z).toBeLessThan(-TABLE.d / 2);
    const b = boardLamp(BOARD.low, BOARD.h);
    expect(b.y).toBeGreaterThan(BOARD.low + BOARD.h);
    expect(slateLamp(SLATE.w, SLATE.foot).x).toBeGreaterThan(SLATE.w / 2);
    expect(slateLamp(SLATE.w, SLATE.foot).kind).toBe('stand');
    expect(lampsKey([{ x: 1, y: 2, z: 3 }])).not.toBe(lampsKey([{ x: 1, y: 2, z: 3.1 }]));
  });
});
