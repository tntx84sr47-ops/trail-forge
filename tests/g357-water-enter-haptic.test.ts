/**
 * G357: water enter splash + haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G357 water enter splash haptic', () => {
  it('plays splash and pulses hit on water enter edge', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/st\.player\.inWater&&!this\.previousWater/);
    expect(src).toMatch(
      /st\.player\.inWater&&!this\.previousWater\)\{this\.play\('splash'\);haptics\.pulse\('hit'\)/,
    );
  });
});
