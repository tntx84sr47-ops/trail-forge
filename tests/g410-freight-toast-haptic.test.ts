/**
 * G410: freight contract toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G410 freight toast haptic', () => {
  it('pulses pack on freight progress and hit on freight deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.fr_accepted/);
    expect(src).toMatch(/toast\.fr_posted['"]\)\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.fr_limit['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
