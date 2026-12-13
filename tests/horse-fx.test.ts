import { describe, expect, it } from 'vitest';
import {
  brakeSlide,
  dustBurst,
  frameRider,
  hairFlutter,
  hoofMark,
  horseCoatOn,
  horseFxOn,
  idleLife,
  jumpHeight,
  lidAngle,
  riderSeatY,
  shouldJump,
  slopeFrame,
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

  it('the eyelid closes over the eye instead of squashing it', () => {
    expect(lidAngle(0)).toBeLessThan(lidAngle(1));
    expect(lidAngle(1) - lidAngle(0)).toBeGreaterThan(0.8);
  });

  it('a hoof print lies on the slope, flat ground stays upright', () => {
    const flat = slopeFrame(2, 2, 2);
    expect(flat.y).toBeCloseTo(1);
    expect(Math.abs(flat.x)).toBeLessThan(0.01);
    const slope = slopeFrame(0, 0.45, 0, 0.45);
    expect(slope.x).toBeLessThan(-0.4);
    expect(slope.y).toBeGreaterThan(0.5);
    const len = Math.hypot(slope.x, slope.y, slope.z);
    expect(len).toBeCloseTo(1);
  });

  it('mount, hop and dismount do not yank the rider through the horse', () => {
    let y = 0;
    let worst = 0;
    for (let i = 0; i < 20; i++) {
      const next = riderSeatY(y, 0.16, true, 1 / 60);
      worst = Math.max(worst, Math.abs(next - y));
      y = next;
    }
    expect(worst).toBeLessThan(0.05);
    expect(y).toBeGreaterThan(0.14);
    const bob = 0.08;
    for (let i = 0; i <= 36; i++) {
      const hop = jumpHeight(i / 36, 0.4);
      const next = riderSeatY(y, bob + hop, true, 1 / 60);
      expect(Math.abs(next - (bob + hop))).toBeLessThan(0.08);
      expect(Math.abs(next - y)).toBeLessThan(0.05);
      y = next;
    }
    worst = 0;
    for (let i = 0; i < 40; i++) {
      const next = riderSeatY(y, 0, false, 1 / 60);
      worst = Math.max(worst, Math.abs(next - y));
      y = next;
    }
    expect(worst).toBeLessThan(0.05);
    expect(y).toBeLessThan(0.02);
    expect(Number.isFinite(y)).toBe(true);
  });

  it('a cleared horse flag still seats the rider on a mid-hop saddle', () => {
    expect(horseCoatOn('')).toBe(true);
    expect(horseCoatOn('?horsecoat=0')).toBe(false);
    const one = frameRider({
      playerMounted: true,
      horseMounted: false,
      anim: 'ride_horse',
      saddle: 0.42,
      prev: 0.39,
      dt: 1 / 60,
    });
    expect(one.held).toBe(true);
    expect(one.y).toBeCloseTo(0.42, 2);
    let y = 0.1;
    for (let i = 0; i < 30; i++) {
      y = frameRider({ playerMounted: true, horseMounted: false, anim: 'idle', saddle: 0.42, prev: y, dt: 1 / 60 }).y;
    }
    expect(y).toBeCloseTo(0.42, 2);
    const off = frameRider({ playerMounted: false, horseMounted: false, anim: 'idle', saddle: 0.42, prev: 0.42, dt: 1 / 60 });
    expect(off.held).toBe(false);
    expect(off.y).toBeLessThan(0.42);
  });

  it('sand and a dry road throw a thicker hoof cloud than grass', () => {
    const sand = dustBurst('sand');
    const road = dustBurst('stone');
    const grass = dustBurst('grass');
    expect(sand.n).toBeGreaterThan(grass.n);
    expect(sand.scale).toBeGreaterThan(grass.scale);
    expect(road.n).toBe(sand.n);
    expect(dustBurst('water').n).toBe(0);
  });
});
