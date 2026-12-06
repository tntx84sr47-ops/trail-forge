/**
 * G489: npc greet presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G489 npc-greet presence gain', () => {
  it('keeps npc-greet in the bank', () => {
    expect(SOUNDS['npc-greet']).toBeTruthy();
  });

  it('raises greet above prior villager floor', () => {
    expect(soundGain('npc-greet')).toBeGreaterThanOrEqual(0.9);
    expect(soundGain('npc-greet')).toBe(soundGain('horse-dash'));
  });
});
