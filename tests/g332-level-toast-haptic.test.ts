/**
 * G332: level-up toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G332 level-up toast haptic', () => {
  it('pulses level haptic on toast.level_up', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.level_up/);
    expect(src).toMatch(/toast\.level_up['"]\)haptics\.pulse\('level'\)/);
  });
});
