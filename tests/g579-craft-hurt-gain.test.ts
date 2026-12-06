/**
 * G579: craft / hurt / demolish / tree-fall presence raise.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';

describe('G579 craft / hurt presence gain', () => {
  it('keeps craft and hurt in the bank', () => {
    expect(SOUNDS.craft).toBeTruthy();
    expect(SOUNDS.hurt).toBeTruthy();
  });

  it('raises craft tier with stations and impact partners', () => {
    expect(soundGain('craft')).toBeGreaterThanOrEqual(0.94);
    expect(soundGain('craft')).toBe(soundGain('capture'));
    expect(soundGain('hurt')).toBe(soundGain('craft'));
    expect(soundGain('demolish')).toBe(soundGain('craft'));
    expect(soundGain('tree-fall')).toBe(soundGain('craft'));
    expect(soundGain('craft-workbench')).toBe(soundGain('craft'));
  });
});
