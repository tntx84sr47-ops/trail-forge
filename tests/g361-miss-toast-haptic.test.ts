/**
 * G361: miss toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G361 miss toast haptic', () => {
  it('pulses hit haptic on toast.miss', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.miss/);
    expect(src).toMatch(/toast\.miss['"]\)haptics\.pulse\('hit'\)/);
  });
});
