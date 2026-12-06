/**
 * G582: level-up / build-complete presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G582 level-up / build-complete presence gain', () => {
  it('keeps level-up and build-complete in the bank', () => {
    expect(SOUNDS['level-up']).toBeTruthy();
    expect(SOUNDS['build-complete']).toBeTruthy();
  });

  it('raises fanfare / complete above craft tier', () => {
    expect(soundGain('level-up')).toBeGreaterThanOrEqual(0.98);
    expect(soundGain('build-complete')).toBeGreaterThanOrEqual(0.98);
    expect(soundGain('level-up')).toBeGreaterThan(soundGain('goal'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('craft'));
    expect(soundGain('build-complete')).toBeGreaterThan(soundGain('build'));
  });
});
