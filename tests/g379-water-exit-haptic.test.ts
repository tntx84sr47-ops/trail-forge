/**
 * G379: water exit haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G379 water exit haptic', () => {
  it('plays water-exit and pulses hit on leave-water edge', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/!st\.player\.inWater&&this\.previousWater/);
    expect(src).toMatch(
      /!st\.player\.inWater&&this\.previousWater\)\{this\.play\('water-exit'\);haptics\.pulse\('hit'\)/,
    );
  });
});
