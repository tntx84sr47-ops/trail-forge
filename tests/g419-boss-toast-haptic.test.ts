/**
 * G419: boss reward toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G419 boss toast haptic', () => {
  it('pulses capture haptic on boss reward / gear toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.boss_reward/);
    expect(src).toMatch(
      /toast\.boss_reward[\s\S]*?toast\.boss_gear_3['"]\)\)haptics\.pulse\('capture'\)/,
    );
  });
});
