/**
 * G440: spawn / crop / load / repair toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G440 spawn crop repair haptic', () => {
  it('pulses pack/craft/hit on spawn crop load repair toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.spawn_cleared['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.crop_standard['"]\)\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.repair_full['"]\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.repair_need_kit['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
