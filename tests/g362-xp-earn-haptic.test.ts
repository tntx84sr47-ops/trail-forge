/**
 * G362: XP earn toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G362 XP earn toast haptic', () => {
  it('pulses level haptic on toast.xp_earn', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.xp_earn/);
    expect(src).toMatch(/toast\.xp_earn['"]\)haptics\.pulse\('level'\)/);
  });
});
