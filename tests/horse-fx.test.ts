import { describe, expect, it } from 'vitest';
import {
  brakeSlide,
  hairFlutter,
  hoofMark,
  horseFxOn,
  idleLife,
  jumpHeight,
  shouldJump,
} from '../client/src/actors/horse-fx.ts';

describe('horse fx', () => {
  it('turns off only with horsefx=0', () => {
    expect(horseFxOn('')).toBe(true);
    expect(horseFxOn('?horsegait=0')).toBe(true);
    expect(horseFxOn('?horsefx=0')).toBe(false);
    expect(horseFxOn('?foo=1&horsefx=0')).toBe(false);
    expect(horseFxOn('?horsefx=1')).toBe(true);
  });

  it('a loose standing horse grazes, looks, steps and snorts; a ridden one does not', () => {
    const loose = idleLife(Math.PI / (2 * 0.35), false, 0);
    expect(loose.graze).toBeGreaterThan(0.9);
    expect(Math.abs(loose.look)).toBeGreaterThan(0.05);
    expect(Math.abs(idleLife(1, false, 0).step)).toBeGreaterThan(0);
    expect(idleLife(0.2, false, 0).snort).toBe(true);
    expect(idleLife(3, false, 0).snort).toBe(false);
    const ridden = idleLife(Math.PI / (2 * 0.35), true, 0);
    expect(ridden.graze).toBe(0);
    expect(ridden.snort).toBe(false);
    expect(ridden.step).toBe(0);
    expect(idleLife(1, false, 4).graze).toBe(0);
  });

  it('the face keeps moving while the horse is ridden', () => {
    const a = idleLife(0.4, true, 8);
    const b = idleLife(1.2, true, 8);
    expect(a.nostril).toBeGreaterThan(0.3);
    expect(a.ear !== b.ear || a.blink !== b.blink).toBe(true);
  });

  it('wind is slow and a gallop adds a faster ripple', () => {
    let wind = 0;
    let gallop = 0;
    for (let i = 0; i < 40; i++) {
      wind = Math.max(wind, Math.abs(hairFlutter(0, i / 20, 'walk')));
      gallop = Math.max(gallop, Math.abs(hairFlutter(8, i / 40, 'gallop')));
    }
    expect(wind).toBeGreaterThan(0.02);
    expect(gallop).toBeGreaterThan(wind);
  });

  it('jumps a low rise and refuses a wall', () => {
    expect(shouldJump(5, 0.4)).toBe(true);
    expect(shouldJump(1, 0.4)).toBe(false);
    expect(shouldJump(5, 0.05)).toBe(false);
    expect(shouldJump(5, 1.4)).toBe(false);
    expect(jumpHeight(0, 0.4)).toBeCloseTo(0);
    expect(jumpHeight(1, 0.4)).toBeCloseTo(0);
    expect(jumpHeight(0.5, 0.4)).toBeGreaterThan(0.35);
  });

  it('braking eases into a slide and the slide dies when speed holds', () => {
    let s = 0;
    for (let i = 0; i < 12; i++) s = brakeSlide(10, s, 1 / 60);
    expect(s).toBeGreaterThan(0.35);
    const mid = s;
    for (let i = 0; i < 40; i++) s = brakeSlide(0, s, 1 / 60);
    expect(s).toBeLessThan(mid * 0.5);
  });

  it('prints on mud and sand, dust at a gallop, splash in water', () => {
    expect(hoofMark('mud', 1.5, true)).toBe('print');
    expect(hoofMark('sand', 2, true)).toBe('print');
    expect(hoofMark('grass', 1.5, true)).toBe('none');
    expect(hoofMark('grass', 8, true)).toBe('dust');
    expect(hoofMark('stone', 8, true)).toBe('none');
    expect(hoofMark('water', 3, true)).toBe('splash');
    expect(hoofMark('water', 3, false)).toBe('splash');
  });
});
