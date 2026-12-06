/**
 * G437: refit toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G437 refit toast haptic', () => {
  it('pulses craft on refit grades and hit on refit deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.refit_plain['"]\)\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.refit_same['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
