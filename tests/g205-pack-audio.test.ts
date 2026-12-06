/**
 * G205: trade-pack load / deliver toast audio.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G205 pack load/deliver audio', () => {
  it('registers pack-load and pack-deliver and maps haul toasts', () => {
    expect('pack-load' in SOUNDS).toBe(true);
    expect('pack-deliver' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.pack_loaded' })).toBe('pack-load');
    expect(eventSound({ type: 'toast', key: 'toast.pack_delivered' })).toBe('pack-deliver');
    expect(eventSound({ type: 'toast', key: 'toast.pack_sold' })).toBe('pack-deliver');
  });
});
