import { describe, it, expect } from 'vitest';
import { SOUND_NAMES, SOUNDS } from '../client/src/audio/bank.ts';
import {
  TELE_STING,
  telegraphSting,
  telegraphStingGain,
} from '../client/src/audio/telegraph-stings.ts';

describe('G173 telegraph shape language', () => {
  it('maps each TelegraphShape to a distinct bank sting', () => {
    expect(TELE_STING.circle).toBe('tele-circle');
    expect(TELE_STING.cone).toBe('tele-cone');
    expect(TELE_STING.strip).toBe('tele-strip');
    expect(new Set(Object.values(TELE_STING)).size).toBe(3);
  });

  it('resolves known shapes and rejects junk', () => {
    expect(telegraphSting('circle')).toBe('tele-circle');
    expect(telegraphSting('cone')).toBe('tele-cone');
    expect(telegraphSting('strip')).toBe('tele-strip');
    expect(telegraphSting(undefined)).toBeNull();
    expect(telegraphSting('sphere')).toBeNull();
  });

  it('registers recipes + gains that differ by shape', () => {
    for (const name of Object.values(TELE_STING)) {
      expect(SOUND_NAMES).toContain(name);
      expect(SOUNDS[name][0]).toBeGreaterThan(0.2);
    }
    expect(telegraphStingGain('cone')).toBeGreaterThan(telegraphStingGain('circle'));
    expect(telegraphStingGain('strip')).toBeGreaterThan(telegraphStingGain('circle'));
  });
});
