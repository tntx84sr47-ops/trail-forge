/**
 * G356: lightning fx liveops haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G356 lightning fx haptic', () => {
  it('pulses liveops haptic on lightning fx with thunder screen feel', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/ev\.name==='lightning'/);
    expect(src).toMatch(
      /ev\.name==='lightning'\)\{screenFeel\.trigger\('thunder'\);haptics\.pulse\('liveops'\)/,
    );
  });
});
