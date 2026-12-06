/**
 * G358: soft land haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G358 soft land haptic', () => {
  it('pulses hit haptic on soft land', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/ev\.type==='land'&&ev\.soft/);
    expect(src).toMatch(/ev\.type==='land'&&ev\.soft\)haptics\.pulse\('hit'\)/);
  });
});
