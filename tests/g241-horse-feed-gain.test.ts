/**
 * G241: horse-feed presence gain bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G241 horse-feed gain', () => {
  it('boosts horse-feed above generic horse-* and ui-toast', () => {
    expect('horse-feed' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.horse_fed' })).toBe('horse-feed');
    expect(soundGain('horse-feed')).toBeGreaterThanOrEqual(0.85);
    // G246: horse-snort also at 0.88 — compare vs generic hoof floor
    expect(soundGain('horse-feed')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-feed')).toBe(soundGain('horse-hurt'));
    expect(soundGain('horse-feed')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
