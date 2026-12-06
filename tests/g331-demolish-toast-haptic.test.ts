/**
 * G331: demolished toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G331 demolish toast haptic', () => {
  it('pulses tree haptic on toast.demolished', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.demolished/);
    expect(src).toMatch(/toast\.demolished['"]\)haptics\.pulse\('tree'\)/);
  });
});
