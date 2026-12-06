/**
 * G263: horse follow / stay mode toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G263 horse mode haptic', () => {
  it('includes follow / stay in the horse toast haptic set', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.horse_follow/);
    expect(src).toMatch(/toast\.horse_stay/);
    expect(src).toMatch(
      /toast\.horse_follow[\s\S]*?toast\.horse_stay[\s\S]*?haptics\.pulse\('horse'\)/,
    );
  });
});
