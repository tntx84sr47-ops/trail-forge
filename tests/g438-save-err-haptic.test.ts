/**
 * G438: save error toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G438 save error haptic', () => {
  it('pulses hit haptic on save_err / save_invalid toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.save_err_cut/);
    expect(src).toMatch(/toast\.save_invalid['"]\)\)haptics\.pulse\('hit'\)/);
  });
});
