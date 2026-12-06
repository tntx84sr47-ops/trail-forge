/**
 * G430: season change toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G430 season toast haptic', () => {
  it('pulses liveops haptic on season wet/dry toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.season_wet/);
    expect(src).toMatch(
      /toast\.season_wet[\s\S]*?toast\.season_dry['"]\)\)haptics\.pulse\('liveops'\)/,
    );
  });
});
