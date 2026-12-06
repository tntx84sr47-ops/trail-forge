/**
 * G326: capture toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G326 capture toast haptic', () => {
  it('pulses capture haptic on toast.capture', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.capture/);
    expect(src).toMatch(/toast\.capture['"]\)haptics\.pulse\('capture'\)/);
  });
});
