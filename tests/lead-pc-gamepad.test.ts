import { describe, expect, it } from 'vitest';
import { lookCurve, pickPad, readPad, stick, STICK_DEADZONE, type PadSnapshot } from '../client/src/input/gamepad.ts';
import { PAD_BUTTONS } from '../client/src/input/bindings.ts';

const snap = (axes: number[], down: number[] = []): PadSnapshot => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })),
});

describe('gamepad', () => {
  it('deadzone: drift gives exactly zero, full deflection gives 1, no jump at the edge', () => {
    expect(stick(0.1, -0.1)).toEqual({ x: 0, y: 0 });
    expect(Math.hypot(stick(1, 0).x, stick(1, 0).y)).toBeCloseTo(1, 6);
    const edge = stick(STICK_DEADZONE + 0.001, 0);
    expect(edge.x).toBeGreaterThan(0);
    expect(edge.x).toBeLessThan(0.01);
    const diag = stick(1, 1);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 6);
  });

  it('look curve keeps the sign and is gentler than linear at small deflection', () => {
    expect(lookCurve(-0.5)).toBeLessThan(0);
    expect(Math.abs(lookCurve(0.3))).toBeLessThan(0.3);
    expect(lookCurve(1)).toBeCloseTo(1, 6);
  });

  it('left stick up moves forward, right stick right turns right, scaled by dt', () => {
    const prev: boolean[] = [];
    const f = readPad(snap([0, -1, 1, 0]), prev, 0.5);
    expect(f.moveZ).toBeCloseTo(1, 6);
    expect(f.moveX).toBe(0);
    expect(f.lookDx).toBeCloseTo(2.6 * 0.5, 6);
    expect(f.lookDy).toBeCloseTo(0, 6);
    expect(f.active).toBe(true);
  });

  it('buttons report one press and one release, Start is the pause edge', () => {
    const prev: boolean[] = [];
    expect(readPad(snap([0, 0, 0, 0], [PAD_BUTTONS.jump!]), prev, 0.016).pressed).toEqual(['jump']);
    const held = readPad(snap([0, 0, 0, 0], [PAD_BUTTONS.jump!]), prev, 0.016);
    expect(held.pressed).toEqual([]);
    expect(held.released).toEqual([]);
    expect(readPad(snap([0, 0, 0, 0]), prev, 0.016).released).toEqual(['jump']);
    expect(readPad(snap([0, 0, 0, 0], [9]), prev, 0.016).pausePressed).toBe(true);
    expect(readPad(snap([0, 0, 0, 0], [9]), prev, 0.016).pausePressed).toBe(false);
  });

  it('an idle pad is not active, so it does not flip the HUD to gamepad mode', () => {
    expect(readPad(snap([0.05, -0.04, 0.02, 0.01]), [], 0.016).active).toBe(false);
  });

  it('pickPad prefers a standard-mapping pad and skips disconnected ones', () => {
    const mk = (mapping: string, connected = true) => ({ mapping, connected }) as unknown as Gamepad;
    expect(pickPad([null, mk('', true), mk('standard')])?.mapping).toBe('standard');
    expect(pickPad([mk('standard', false)])).toBeNull();
    expect(pickPad(undefined)).toBeNull();
  });
});

describe('gamepad menu edges', () => {
  it('reports raw button edges once and a 4-way stick direction once per push', () => {
    const prev: boolean[] = [];
    const st = { dir: null as string | null };
    expect(readPad(snap([0, 0, 0, 0], [13]), prev, 0.016, st).edges).toEqual([13]);
    expect(readPad(snap([0, 0, 0, 0], [13]), prev, 0.016, st).edges).toEqual([]);
    expect(readPad(snap([0, 0, 0, 0]), prev, 0.016, st).edges).toEqual([]);
    expect(readPad(snap([0, 1, 0, 0]), prev, 0.016, st).stickDir).toBe('down');
    expect(readPad(snap([0, 1, 0, 0]), prev, 0.016, st).stickDir).toBeNull(); // still held: no repeat
    expect(readPad(snap([0, 0, 0, 0]), prev, 0.016, st).stickDir).toBeNull();
    expect(readPad(snap([-1, 0, 0, 0]), prev, 0.016, st).stickDir).toBe('left');
  });
});
