/**
 * G245: horse-snort presence gain for summon toast + living-warn edge.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G245 horse-snort presence gain', () => {
  it('keeps horse-snort in the bank', () => {
    expect(SOUNDS['horse-snort']).toBeTruthy();
  });

  it('raises horse-snort above generic hoof floor / toast', () => {
    expect(soundGain('horse-snort')).toBeGreaterThanOrEqual(0.85);
    expect(soundGain('horse-snort')).toBe(soundGain('horse-mount'));
    expect(soundGain('horse-snort')).toBeGreaterThan(soundGain('hoof-grass'));
    expect(soundGain('horse-snort')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
