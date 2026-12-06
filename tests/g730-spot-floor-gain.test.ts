/**
 * G730: generic spot ambience floor raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G730 spot floor presence gain', () => {
  it('keeps diegetic spots in the bank', () => {
    expect(SOUNDS['spot-shore']).toBeTruthy();
    expect(SOUNDS['spot-village']).toBeTruthy();
  });

  it('keeps shore/village above the raised generic floor', () => {
    expect(soundGain('spot-shore')).toBeGreaterThanOrEqual(0.84);
    expect(soundGain('spot-village')).toBeGreaterThan(soundGain('spot-shore'));
  });
});
