/**
 * G445: combat / survival toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G445 survival toast haptic', () => {
  it('pulses hit on survival damage and capture on carcass/rescue', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.animal_down['"]\)\)haptics\.pulse\('hit'\)/);
    expect(src).toMatch(/toast\.bank_rescue['"]\)\)haptics\.pulse\('capture'\)/);
  });
});
