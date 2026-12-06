/**
 * G325: eat / drink toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G325 eat / drink toast haptic', () => {
  it('pulses hit haptic on eat and drink toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.eat/);
    expect(src).toMatch(/toast\.drink/);
    expect(src).toMatch(
      /toast\.eat[\s\S]*?toast\.drink[\s\S]*?haptics\.pulse\('hit'\)/,
    );
  });
});
