/**
 * G538: shore / fire spot presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G538 shore / fire spot presence gain', () => {
  it('keeps shore and fire spots in the bank', () => {
    expect(SOUNDS['spot-shore']).toBeTruthy();
    expect(SOUNDS['spot-fire']).toBeTruthy();
  });

  it('raises shore/fire above generic floor under village', () => {
    expect(soundGain('spot-shore')).toBeGreaterThanOrEqual(0.74);
    expect(soundGain('spot-fire')).toBe(soundGain('spot-shore'));
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-shore'));
  });
});
