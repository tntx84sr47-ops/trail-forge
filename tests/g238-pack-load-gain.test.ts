/**
 * G238: pack-load / pack-deliver presence gain bump.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G238 pack load/deliver gain', () => {
  it('boosts pack-load and pack-deliver gains', () => {
    expect('pack-load' in SOUNDS).toBe(true);
    expect('pack-deliver' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.pack_loaded' })).toBe('pack-load');
    expect(eventSound({ type: 'toast', key: 'toast.pack_delivered' })).toBe('pack-deliver');
    expect(soundGain('pack-load')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('pack-deliver')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('pack-deliver')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
