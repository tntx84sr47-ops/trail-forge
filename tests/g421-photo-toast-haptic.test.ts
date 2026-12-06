/**
 * G421: photo toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G421 photo toast haptic', () => {
  it('pulses capture on photo success and hit on deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.photo_new/);
    expect(src).toMatch(/toast\.photo_again['"]\)\)haptics\.pulse\('capture'\)/);
    expect(src).toMatch(/toast\.photo_only['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
