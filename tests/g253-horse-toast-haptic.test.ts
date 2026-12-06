/**
 * G253: living-mount feed/hurt toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G253 horse toast haptic', () => {
  it('pulses horse haptic on feed / hurt / downed toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.horse_fed/);
    expect(src).toMatch(/toast\.horse_fed_full/);
    expect(src).toMatch(/toast\.horse_hurt/);
    expect(src).toMatch(/toast\.horse_downed/);
    expect(src).toMatch(
      /ev\.key==='toast\.horse_fed'[\s\S]*?haptics\.pulse\('horse'\)/,
    );
  });
});
