/**
 * G201: living-mount feed / hurt toast → bank stings.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G201 horse feed/hurt audio', () => {
  it('registers horse-feed and horse-hurt in the bank with mount-family gain', () => {
    expect('horse-feed' in SOUNDS).toBe(true);
    expect('horse-hurt' in SOUNDS).toBe(true);
    expect(soundGain('horse-feed')).toBeGreaterThanOrEqual(0.6);
    expect(soundGain('horse-hurt')).toBeGreaterThanOrEqual(0.6);
  });

  it('maps living-mount toasts to the new stings', () => {
    expect(eventSound({ type: 'toast', key: 'toast.horse_fed' })).toBe('horse-feed');
    expect(eventSound({ type: 'toast', key: 'toast.horse_fed_full' })).toBe('horse-feed');
    expect(eventSound({ type: 'toast', key: 'toast.horse_hurt' })).toBe('horse-hurt');
    expect(eventSound({ type: 'toast', key: 'toast.horse_downed' })).toBe('horse-hurt');
    expect(eventSound({ type: 'toast', key: 'toast.horse_dash' })).toBe('horse-dash');
  });
});
