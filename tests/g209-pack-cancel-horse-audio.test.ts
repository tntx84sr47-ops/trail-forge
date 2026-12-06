/**
 * G209: pack cancel + horse summon toast audio.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G209 pack cancel / horse summon audio', () => {
  it('maps cancel and summon toasts to bank stings', () => {
    expect('pack-cancel' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.pack_cancelled' })).toBe('pack-cancel');
    expect(eventSound({ type: 'toast', key: 'toast.horse_summon' })).toBe('horse-snort');
    expect(eventSound({ type: 'toast', key: 'toast.horse_ready' })).toBe('horse-snort');
  });
});
