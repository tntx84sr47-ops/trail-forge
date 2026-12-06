/**
 * G441: trader / upkeep / room / skill / access toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G441 trader upkeep skill haptic', () => {
  it('pulses pack/hit/level on trader upkeep room skill toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.access_set['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.skill_no['"]\)\)haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.skill_point['"]\)haptics\.pulse\('level'\)/);
  });
});
