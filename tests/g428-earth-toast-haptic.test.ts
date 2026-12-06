/**
 * G428: earthworks toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G428 earth toast haptic', () => {
  it('pulses craft on earth_done and hit on earth deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.earth_done['"]\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.earth_stale['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
