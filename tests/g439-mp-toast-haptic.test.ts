/**
 * G439: multiplayer gate toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G439 mp toast haptic', () => {
  it('pulses hit haptic on mp gate toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.mp_child_unsafe/);
    expect(src).toMatch(/toast\.mp_unknown_player['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
