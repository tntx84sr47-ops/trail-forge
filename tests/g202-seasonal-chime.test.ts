/**
 * G202: seasonal liveops toast → dedicated chime (not generic ui-toast).
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G202 seasonal chime', () => {
  it('maps toast.seasonal to seasonal-chime in the bank', () => {
    expect('seasonal-chime' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.seasonal' })).toBe('seasonal-chime');
    // unrelated toast still uses the soft UI ping
    expect(eventSound({ type: 'toast', key: 'toast.horse_summon' })).toBe('ui-toast');
  });
});
