/**
 * G213: horse dismiss / follow / stay toast audio.
 */
import { describe, it, expect } from 'vitest';
import { eventSound } from '../client/src/audio/events';

describe('G213 horse mode audio', () => {
  it('maps dismiss and mode toasts to bank stings', () => {
    expect(eventSound({ type: 'toast', key: 'toast.horse_dismiss' })).toBe('horse-mount');
    expect(eventSound({ type: 'toast', key: 'toast.horse_follow' })).toBe('ui-tab');
    expect(eventSound({ type: 'toast', key: 'toast.horse_stay' })).toBe('ui-tab');
  });
});
