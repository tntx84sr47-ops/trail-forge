/**
 * G375: new_game toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G375 new_game toast haptic', () => {
  it('pulses level haptic on toast.new_game', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.new_game/);
    expect(src).toMatch(/toast\.new_game['"]\)haptics\.pulse\('level'\)/);
  });
});
