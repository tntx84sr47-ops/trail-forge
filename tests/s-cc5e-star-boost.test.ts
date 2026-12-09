/* S-cc5e354 — on Low graphics (Profile.soft: low / battery saver / software) the dizzy and hit stars over a boss are
   bigger and brighter; Medium and up keep the old look. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { starLook, LOW_SCALE, STAR_COLOR, STAR_COLOR_LOW, HIT_COLOR, HIT_COLOR_LOW } from '../client/src/combat/star-boost.ts';

const lum = (c: number) => 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);

describe('S-cc5e354 star look on Low graphics', () => {
  it('soft profiles get bigger, brighter stars; others keep the old look', () => {
    expect(starLook({ soft: false })).toEqual({ scale: 1, star: STAR_COLOR, hit: HIT_COLOR, low: false });
    expect(starLook(null).low).toBe(false);
    const low = starLook({ soft: true });
    expect(low.low).toBe(true);
    expect(low.scale).toBe(LOW_SCALE);
    expect(LOW_SCALE).toBeGreaterThanOrEqual(1.3);
    expect(LOW_SCALE).toBeLessThanOrEqual(1.6);
    expect(lum(STAR_COLOR_LOW)).toBeGreaterThan(lum(STAR_COLOR));
    expect(lum(HIT_COLOR_LOW)).toBeGreaterThan(lum(HIT_COLOR));
    expect(STAR_COLOR_LOW & 255).toBeLessThan(STAR_COLOR & 255); // more saturated: near-white washed out on a pale sky
    // the hit stars stay warmer than the dizzy stars so the two rings still read apart
    expect(lum(HIT_COLOR_LOW)).toBeLessThan(lum(STAR_COLOR_LOW));
  });

  it('dizzy-stars.ts reads the live graphics profile every frame and scales both rings', () => {
    const src = readFileSync('client/src/combat/dizzy-stars.ts', 'utf8');
    expect(src).toMatch(/starLook\(gfx\.p\)/);
    expect(src).toMatch(/e \* look\.scale/);
    expect(src).toMatch(/\* e \* look\.scale/);
    expect(src.match(/toneMapped: false/g)?.length).toBe(2); // Low colours reach the screen exactly
  });
});
