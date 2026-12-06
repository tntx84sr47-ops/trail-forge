/**
 * G427: fertilizer toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G427 fert toast haptic', () => {
  it('pulses craft on fert progress and hit on fert_far', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.fert_ok/);
    expect(src).toMatch(/toast\.fert_done['"]\)\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.fert_far['"]\)haptics\.pulse\('hit'\)/);
  });
});
