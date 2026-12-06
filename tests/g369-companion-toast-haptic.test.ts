/**
 * G369: Adam / Jac companion toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G369 companion toast haptic', () => {
  it('pulses pack haptic on adam/jac companion toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.adam_carry/);
    expect(src).toMatch(/toast\.jac_follow/);
    expect(src).toMatch(
      /toast\.adam_carry[\s\S]*?toast\.jac_follow[\s\S]*?haptics\.pulse\('pack'\)/,
    );
  });
});
