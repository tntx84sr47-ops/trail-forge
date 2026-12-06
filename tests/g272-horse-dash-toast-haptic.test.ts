/**
 * G272: horse dash toast haptic (pairs with dash-edge whoosh).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G272 horse dash toast haptic', () => {
  it('includes toast.horse_dash in the horse toast haptic set', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.horse_dash/);
    expect(src).toMatch(
      /toast\.horse_dash[\s\S]*?haptics\.pulse\('horse'\)/,
    );
  });
});
