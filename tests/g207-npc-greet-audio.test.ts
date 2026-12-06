/**
 * G207: villager wave edge → npc-greet bank sting.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { GREET_IN, GREET_OUT, greetStep, takeGreetStarted } from '../client/src/actors/npc-style';

describe('G207 npc greet audio', () => {
  it('registers a quiet npc-greet in the bank', () => {
    expect('npc-greet' in SOUNDS).toBe(true);
    expect(soundGain('npc-greet')).toBeGreaterThan(0.5);
  });

  it('fires takeGreetStarted once when a wave arms', () => {
    const g = { armed: true, t: 0 };
    expect(takeGreetStarted(g)).toBe(false);
    greetStep(g, GREET_OUT + 1, 'idle', 0.1); // stay armed far away
    expect(g.armed).toBe(true);
    greetStep(g, GREET_IN - 0.5, 'idle', 0.05);
    expect(takeGreetStarted(g)).toBe(true);
    expect(takeGreetStarted(g)).toBe(false);
  });
});
