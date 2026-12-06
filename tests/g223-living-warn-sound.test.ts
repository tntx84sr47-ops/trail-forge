/**
 * G223: living-mount warn edge → horse-snort once.
 */
import { describe, it, expect } from 'vitest';
import { livingWarnSound } from '../shared/horse-living-hud.ts';

describe('G223 living warn sound', () => {
  it('fires once when hunger or slow first arms', () => {
    expect(livingWarnSound(null, { hungerLow: true, slow: false })).toBe('horse-snort');
    expect(livingWarnSound({ hungerLow: false, slow: false }, { hungerLow: false, slow: true })).toBe(
      'horse-snort',
    );
    expect(
      livingWarnSound({ hungerLow: false, slow: false }, { hungerLow: true, slow: true }),
    ).toBe('horse-snort');
  });

  it('stays silent on hold or clear', () => {
    expect(livingWarnSound({ hungerLow: true, slow: false }, { hungerLow: true, slow: false })).toBeNull();
    expect(livingWarnSound({ hungerLow: true, slow: true }, { hungerLow: true, slow: true })).toBeNull();
    expect(livingWarnSound({ hungerLow: true, slow: false }, { hungerLow: false, slow: false })).toBeNull();
    expect(livingWarnSound(null, { hungerLow: false, slow: false })).toBeNull();
  });
});
