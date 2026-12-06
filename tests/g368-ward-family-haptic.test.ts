/**
 * G368: ward / family-safe toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G368 ward / family-safe toast haptic', () => {
  it('pulses liveops haptic on ward_on / family_safe', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.ward_on/);
    expect(src).toMatch(/toast\.family_safe/);
    expect(src).toMatch(
      /toast\.ward_on[\s\S]*?toast\.family_safe[\s\S]*?haptics\.pulse\('liveops'\)/,
    );
  });
});
