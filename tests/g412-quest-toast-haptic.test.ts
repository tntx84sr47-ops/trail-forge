/**
 * G412: quest start/step/reward toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G412 quest toast haptic', () => {
  it('pulses level haptic on quest progress toasts', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.quest_start/);
    expect(src).toMatch(
      /toast\.quest_start[\s\S]*?toast\.quest_reward['"]\)\)haptics\.pulse\('level'\)/,
    );
  });
});
