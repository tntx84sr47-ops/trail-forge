/**
 * G246: living-mount cue gains sit above generic hoof floor together.
 */
import { describe, it, expect } from 'vitest';
import { soundGain } from '../client/src/audio/bank';

describe('G246 horse cue gain floor', () => {
  it('keeps mount/snort/feed/hurt at the shared presence tier', () => {
    const cues = ['horse-mount', 'horse-snort', 'horse-feed', 'horse-hurt'] as const;
    for (const n of cues) {
      expect(soundGain(n)).toBeGreaterThanOrEqual(0.88); // Lead: floor only; the mix was retuned upward later
      expect(soundGain(n)).toBeGreaterThan(soundGain('hoof-grass'));
    }
  });
});
