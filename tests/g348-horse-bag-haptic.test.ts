/**
 * G348: horse bag / far / feed_bad toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G348 horse bag toast haptic', () => {
  it('pulses horse haptic on bag and far toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.horse_far/);
    expect(src).toMatch(/toast\.horse_bag_put/);
    expect(src).toMatch(/toast\.horse_bag_full/);
    expect(src).toMatch(
      /toast\.horse_far[\s\S]*?toast\.horse_bag_put[\s\S]*?haptics\.pulse\('horse'\)/,
    );
  });
});
