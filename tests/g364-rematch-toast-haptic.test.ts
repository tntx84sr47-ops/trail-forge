/**
 * G364: rematch reward toast haptic.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G364 rematch reward toast haptic', () => {
  it('pulses capture haptic on toast.rematch_reward', () => {
    const src = readFileSync('client/src/audio/sfx.ts', 'utf8');
    expect(src).toMatch(/toast\.rematch_reward/);
    expect(src).toMatch(/toast\.rematch_reward['"]\)haptics\.pulse\('capture'\)/);
  });
});
