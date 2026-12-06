/**
 * G661: generic spot ambience floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G661 spot floor presence gain', () => {
  it('keeps diegetic spots in the bank', () => {
    expect(SOUNDS['spot-shore']).toBeTruthy();
    expect(SOUNDS['spot-village']).toBeTruthy();
  });

  it('keeps shore/village above the raised generic floor', () => {
    expect(soundGain('spot-shore')).toBeGreaterThanOrEqual(0.78);
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-shore'));
  });
});
