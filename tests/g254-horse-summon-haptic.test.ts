/**
 * G254: horse summon / ready / dismiss toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G254 horse summon haptic', () => {
  it('includes summon / ready / dismiss in the horse toast haptic set', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.horse_summon/);
    expect(src).toMatch(/toast\.horse_ready/);
    expect(src).toMatch(/toast\.horse_dismiss/);
    expect(src).toMatch(
      /toast\.horse_summon[\s\S]*?toast\.horse_ready[\s\S]*?toast\.horse_dismiss[\s\S]*?haptics\.pulse\('horse'\)/,
    );
  });
});
