/**
 * G398: cart toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G398 cart toast haptic', () => {
  it('pulses horse haptic on cart hitch/move/deny toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.cart_hitched/);
    expect(src).toMatch(/toast\.cart_need_horse/);
    expect(src).toMatch(
      /toast\.cart_hitched[\s\S]*?toast\.cart_need_horse['"]\)\)haptics\.pulse\('horse'\)/,
    );
  });
});
