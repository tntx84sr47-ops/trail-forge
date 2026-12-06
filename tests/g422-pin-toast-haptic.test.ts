/**
 * G422: PIN toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G422 pin toast haptic', () => {
  it('pulses level on pin ok and hit on pin deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pin_set/);
    expect(src).toMatch(/toast\.pin_ok['"]\)\)haptics\.pulse\('level'\)/);
    expect(src).toMatch(/toast\.pin_need['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
