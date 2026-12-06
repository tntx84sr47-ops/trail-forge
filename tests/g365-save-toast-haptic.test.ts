/**
 * G365: save ready / loaded toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G365 save toast haptic', () => {
  it('pulses level haptic on saved / save_loaded toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.saved/);
    expect(src).toMatch(/toast\.save_loaded/);
    expect(src).toMatch(
      /toast\.saved[\s\S]*?toast\.save_loaded[\s\S]*?haptics\.pulse\('level'\)/,
    );
  });
});
