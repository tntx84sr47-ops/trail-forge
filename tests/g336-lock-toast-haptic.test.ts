/**
 * G336: lock on/off toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G336 lock toast haptic', () => {
  it('pulses hit haptic on lock_on / lock_off toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.lock_on/);
    expect(src).toMatch(/toast\.lock_off/);
    expect(src).toMatch(
      /toast\.lock_on[\s\S]*?toast\.lock_off[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
