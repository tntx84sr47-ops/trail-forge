/**
 * G235: npc-greet presence gain bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G235 npc-greet gain', () => {
  it('registers npc-greet and boosts its gain', () => {
    expect('npc-greet' in SOUNDS).toBe(true);
    expect(soundGain('npc-greet')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('npc-greet')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
