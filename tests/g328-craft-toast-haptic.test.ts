/**
 * G328: craft done / crafted toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G328 craft toast haptic', () => {
  it('pulses craft haptic on craft_done / crafted toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.craft_done/);
    expect(src).toMatch(/toast\.crafted/);
    expect(src).toMatch(
      /toast\.craft_done[\s\S]*?toast\.crafted[\s\S]*?haptics\.pulse\('craft'\)/,
    );
  });
});
