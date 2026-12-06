/**
 * G242: horse-hurt presence gain bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G242 horse-hurt gain', () => {
  it('boosts horse-hurt for toast.horse_hurt / downed', () => {
    expect('horse-hurt' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.horse_hurt' })).toBe('horse-hurt');
    expect(eventSound({ type: 'toast', key: 'toast.horse_downed' })).toBe('horse-hurt');
    expect(soundGain('horse-hurt')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('horse-hurt')).toBeGreaterThan(soundGain('horse-snort'));
  });
});
