/**
 * G360: lasso toast capture haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G360 lasso toast haptic', () => {
  it('pulses capture haptic on toast.lasso', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.lasso/);
    expect(src).toMatch(/toast\.lasso['"]\)haptics\.pulse\('capture'\)/);
  });
});
