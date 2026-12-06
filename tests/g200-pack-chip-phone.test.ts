/**
 * G200: compact pack chip + phone width gate for the mount bar.
 */
import { describe, it, expect } from 'vitest';
import {
  packChipPhoneWidth,
  packDestChipText,
  type PackDestGuide,
} from '../shared/pack-dest-guide.ts';

const guide: PackDestGuide = {
  to: 'lakeside',
  distM: 240.4,
  card: 'NE',
  phase: 'travel',
  sig: 'lakeside|NE|240|travel',
};

describe('G200 pack chip phone polish', () => {
  it('gates phone layout at 420 px', () => {
    expect(packChipPhoneWidth(0)).toBe(false);
    expect(packChipPhoneWidth(420)).toBe(true);
    expect(packChipPhoneWidth(421)).toBe(false);
  });

  it('omits village id on phone; keeps full form on desktop', () => {
    expect(packDestChipText(guide, 'en')).toBe('Pack → lakeside NE 240m');
    expect(packDestChipText(guide, 'en', { phone: true })).toBe('Pack NE 240m');
    expect(packDestChipText(guide, 'ru', { phone: true })).toBe('Груз NE 240м');
  });
});
