/**
 * G431: family store / deny toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G431 family store haptic', () => {
  it('pulses pack on family_ok and hit on family deny', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.family_ok['"]\)haptics\.pulse\('pack'\)/);
    expect(src).toMatch(/toast\.family_no_kill['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
