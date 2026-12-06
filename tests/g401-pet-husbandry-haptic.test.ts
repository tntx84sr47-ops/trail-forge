/**
 * G401: pet / husbandry toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G401 pet husbandry haptic', () => {
  it('pulses capture haptic on pet / husbandry toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.pet_feed/);
    expect(src).toMatch(/toast\.husbandry_tame/);
    expect(src).toMatch(
      /toast\.pet_feed[\s\S]*?toast\.husbandry_tame['"]\)\)haptics\.pulse\('capture'\)/,
    );
  });
});
