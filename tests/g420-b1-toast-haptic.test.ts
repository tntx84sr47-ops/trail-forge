/**
 * G420: B1 thief toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G420 b1 toast haptic', () => {
  it('pulses hit on steal/dig and capture on drop', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.b1_steal/);
    expect(src).toMatch(/toast\.b1_dig['"]\)\)haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.b1_drop['"]\)haptics\.pulse\('capture'\)/);
  });
});
