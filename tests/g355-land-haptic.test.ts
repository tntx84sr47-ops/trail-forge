/**
 * G355: hard land haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G355 hard land haptic', () => {
  it('pulses hit haptic on hard land with screen feel', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/ev\.type==='land'&&!ev\.soft/);
    expect(src).toMatch(
      /ev\.type==='land'&&!ev\.soft\)\{screenFeel\.trigger\('land'\);haptics\.pulse\('hit'\)/,
    );
  });
});
