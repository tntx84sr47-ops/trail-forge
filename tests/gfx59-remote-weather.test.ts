import { describe, expect, it } from 'vitest';
import { MemberWeather, memberBody } from '../client/src/net/remote-held-model.ts';
import { readFileSync } from 'node:fs';
import type { GameState } from '../shared/types.ts';

const at = (x: number, z: number, extra: Record<string, unknown> = {}) => ({ position: { x, y: 2, z }, inWater: false, mounted: false, ...extra });
const stateWith = (player: Record<string, unknown>) => ({ activeId: 'A', player: at(0, 0), slices: { B: { player } } }) as unknown as GameState;
const rain = { weather: 'rain', walked: 0, inWater: false, swimming: false };

describe('GFX-59 other family members in the weather (model)', () => {
  it('reads a member body from their own slice; unknown or broken positions are null', () => {
    expect(memberBody(stateWith(at(3, 4, { swimming: true })), 'B')).toEqual({ x: 3, y: 2, z: 4, inWater: false, swimming: true, mounted: false });
    expect(memberBody(stateWith(at(3, 4)), 'C')).toBeNull();
    expect(memberBody(stateWith({ position: { x: NaN, y: 0, z: 1 } }), 'B')).toBeNull();
    expect(memberBody(stateWith(at(1, 1)), 'A')!.x).toBe(0); // the active member reads the top level
  });

  it('walked comes from the position change; riding keeps the boots clean; a teleport counts at most 5 m', () => {
    const m = new MemberWeather();
    expect(m.move(1000, { x: 0, z: 0 }, false)).toEqual({ dt: 0, walked: 0 });
    expect(m.move(1500, { x: 3, z: 4 }, false)).toEqual({ dt: 0.5, walked: 5 });
    expect(m.move(2000, { x: 6, z: 8 }, true).walked).toBe(0);
    expect(m.move(2500, { x: 600, z: 8 }, false).walked).toBe(5);
  });

  it('each member soaks on their own: one in the rain gets wet, the other wading gets wet legs only (in clear weather)', () => {
    const b = new MemberWeather();
    const c = new MemberWeather();
    for (let k = 0; k < 120; k++) {
      b.w.step(1, rain);
      c.w.step(1, { ...rain, weather: 'clear', inWater: true });
    }
    expect(b.w.wet).toBeGreaterThan(0.5);
    expect(c.w.wet).toBe(0);
    expect(c.w.low).toBe(1);
    expect(b.key('chest')).not.toBe(c.key('chest'));
    expect(c.key('feet')).not.toBe(new MemberWeather().key('feet'));
  });

  it('remote-held applies the member weather to gear and the held tool, keyed in the signature, switchable', () => {
    const src = readFileSync(new URL('../client/src/net/remote-held.ts', import.meta.url), 'utf8');
    expect(src).toContain("mw.w.look(c.slot)");
    expect(src).toContain("mw.w.look('tool'), mud: 0");
    expect(src).toContain('gearWeatherOn()');
    expect(src).toMatch(/wk\('tool'\)/);
    expect(src).toContain('underCover(input)');
    expect(src).toContain('qaWeather');
  });
});
