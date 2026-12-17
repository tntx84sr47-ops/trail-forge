/** WORLD MAP-REAL-38 — how long by trail: the rest of a way, grade, travel time and its text (RU/EN). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIMB_MIN, DESCENT_MAX, drawMinimapReadout, readoutBox, readoutHit, goalLabel, wayReadout, gradeMul, minutesText, RIDE_SPEED, travelText, WALK_SPEED, wayAhead, wayTime } from '../client/src/ui/panels/map-way.ts';
import { ourCartText } from '../client/src/ui/panels/map-our-cart.ts';
import { AA_HORSE } from '../shared/horse-aa.ts';

describe('MAP-REAL-38 travel time by trail', () => {
  it('speeds are the game\'s own: adult walk 3.8 m/s in create-game, ride × AA_HORSE.rideMul', () => {
    const src = readFileSync('shared/create-game.ts', 'utf8');
    expect(src).toContain(`state.childMode && moving ? 5.2 : ${WALK_SPEED})`);
    expect(RIDE_SPEED).toBeCloseTo(WALK_SPEED * AA_HORSE.rideMul);
  });
  it('wayAhead: the line from the nearest point to the end', () => {
    const L = [{ x: 0, z: 0 }, { x: 0, z: 100 }, { x: 50, z: 100 }];
    expect(wayAhead(L, { x: 3, z: 40 })).toEqual([{ x: 0, z: 40 }, { x: 0, z: 100 }, { x: 50, z: 100 }]);
    expect(wayAhead(L, { x: -5, z: -5 })).toEqual(L);
    expect(wayTime(wayAhead(L, { x: 80, z: 100 }), WALK_SPEED)).toBe(0); // past the end: nothing left
  });
  it('grade: climbs slow you down to 45 %, descents help up to +15 %', () => {
    expect(gradeMul(0)).toBe(1);
    expect(gradeMul(0.1)).toBeCloseTo(0.6);
    expect(gradeMul(0.5)).toBe(CLIMB_MIN);
    expect(gradeMul(-0.05)).toBeCloseTo(1.075);
    expect(gradeMul(-0.5)).toBe(DESCENT_MAX);
  });
  it('wayTime: flat = metres / speed; a hill on the way costs time; riding is faster', () => {
    const L = [{ x: 0, z: 0 }, { x: 380, z: 0 }];
    expect(wayTime(L, WALK_SPEED)).toBeCloseTo(100);
    const hill = wayTime([{ x: 0, z: 0 }, { x: 100, z: 0 }], WALK_SPEED, (x) => x * 0.1); // 10 % climb
    expect(hill).toBeCloseTo(100 / (WALK_SPEED * 0.6));
    expect(wayTime(L, RIDE_SPEED)).toBeLessThan(wayTime(L, WALK_SPEED) / 2);
  });
  it('texts (RU/EN): minutes, foot / horse, goal label and our-cart card', () => {
    expect(minutesText(30, false)).toBe('< 1 min');
    expect(minutesText(170, true)).toBe('≈ 3 мин');
    expect(travelText(170, 70, false)).toBe('≈ 3 min 🚶 / ≈ 1 min 🐴');
    expect(travelText(170, null, true)).toBe('≈ 3 мин 🚶');
    expect(goalLabel('📜', false, 712, false, '≈ 3 min 🚶')).toBe('📜 Goal · 710 m · ≈ 3 min 🚶');
    expect(goalLabel('📜', false, 712, true, '≈ 3 min 🚶')).toBe('📜 Goal'); // toddler
    const cart = { x: 100, z: -50, yaw: 0, hitchedHorseId: null, cargo: { wood: 40 } };
    expect(ourCartText(cart, { x: 0, z: -50 }, false, 150, '≈ 1 min 🚶')).toBe('Our cart · 🪵 40 · 150 m by trail → · ≈ 1 min 🚶 · parked');
    expect(ourCartText(cart, { x: 99, z: -50 }, false, 150, '≈ 1 min 🚶')).toBe('Our cart · 🪵 40 · parked'); // right by it
  });
  it('MAP-REAL-39: minimap readout — adults minutes, kids metres, toddler and arrival nothing (RU/EN)', () => {
    expect(wayReadout('cart', 183, 130, false, false, false)).toBe('🛒 ≈ 2 min');
    expect(wayReadout('cart', 183, 0, true, false, true)).toBe('🛒 180 м');
    expect(wayReadout('goal', 352, 40, false, false, true)).toBe('📜 < 1 мин');
    expect(wayReadout('goal', 352, 0, true, false, false)).toBe('📜 350 m');
    expect(wayReadout('goal', 352, 90, true, true, false)).toBe(''); // toddler
    expect(wayReadout('cart', 6, 2, false, false, false)).toBe(''); // there
    const calls: string[] = [];
    const ctx: Record<string, unknown> = { measureText: () => ({ width: 40 }) };
    for (const m of ['save', 'restore', 'beginPath', 'roundRect', 'fill', 'stroke']) ctx[m] = () => calls.push(m);
    ctx.fillText = (t: string) => calls.push(`text:${t}`);
    drawMinimapReadout(ctx as unknown as CanvasRenderingContext2D, '🛒 ≈ 2 min', 160);
    expect(calls).toContain('text:🛒 ≈ 2 min');
    calls.length = 0;
    drawMinimapReadout(ctx as unknown as CanvasRenderingContext2D, '', 160);
    expect(calls).toEqual([]);
  });
  it('MAP-REAL-40: the pill remembers where it was drawn; taps hit it with slack; a hidden pill takes no taps', () => {
    const ctx: Record<string, unknown> = { measureText: () => ({ width: 40 }) };
    for (const m of ['save', 'restore', 'beginPath', 'roundRect', 'fill', 'stroke', 'fillText']) ctx[m] = () => {};
    drawMinimapReadout(ctx as unknown as CanvasRenderingContext2D, '🛒 ≈ 2 min', 200);
    expect(readoutBox.x0).toBe(75);
    expect(readoutBox.x1).toBe(125);
    expect(readoutHit(100, 158, 0)).toBe(true);
    expect(readoutHit(70, 158, 0)).toBe(false);
    expect(readoutHit(70, 158, 8)).toBe(true);
    expect(readoutHit(100, 100, 8)).toBe(false); // the middle of the disc still opens the map
    drawMinimapReadout(ctx as unknown as CanvasRenderingContext2D, '', 200);
    expect(readoutHit(100, 158, 8)).toBe(false);
  });
});
