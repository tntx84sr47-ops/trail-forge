/**
 * G373: native combat / care toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G373 native toast haptic', () => {
  it('pulses hit on hostile and capture on care/defeat toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.native_hit/);
    expect(src).toMatch(/toast\.native_defeat/);
    expect(src).toMatch(/toast\.native_hit[\s\S]*?haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.native_defeat[\s\S]*?haptics\.pulse\('capture'\)/);
  });
});
