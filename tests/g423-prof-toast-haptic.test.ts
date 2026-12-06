/**
 * G423: profession up toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G423 prof toast haptic', () => {
  it('pulses level haptic on profession up toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.prof_up_forager/);
    expect(src).toMatch(
      /toast\.prof_up_forager[\s\S]*?toast\.prof_up_woodcutter['"]\)\)haptics\.pulse\('level'\)/,
    );
  });
});
