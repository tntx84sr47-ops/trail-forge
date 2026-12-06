/**
 * G446: inventory / equip / wear toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G446 inventory toast haptic', () => {
  it('pulses craft on equip/use and hit on break/wear', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.recipes_unlocked['"]\)\)haptics\.pulse\('craft'\)/);
    expect(src).toMatch(/toast\.wear25['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
