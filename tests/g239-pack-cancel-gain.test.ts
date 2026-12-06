/**
 * G239: pack-cancel presence gain bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G239 pack-cancel gain', () => {
  it('boosts pack-cancel gain for toast.pack_cancelled', () => {
    expect('pack-cancel' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.pack_cancelled' })).toBe('pack-cancel');
    expect(soundGain('pack-cancel')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('pack-cancel')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
