/**
 * G215: map-v2 liveops chip uses the same seasonalLiveopsChip as the minimap.
 */
import { describe, it, expect } from 'vitest';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';

describe('G215 map liveops chip', () => {
  it('produces harvest copy for Moontrail harvest window', () => {
    const bias = seasonalBias(Date.UTC(2026, 8, 20), 'moontrail');
    const chip = seasonalLiveopsChip(bias);
    expect(chip?.kind).toBe('harvest');
    expect(liveopsChipText(chip!, 'en')).toMatch(/Harvest/);
    expect(chip!.sig).toBe('harvest');
  });

  it('produces storm copy for Florida storm watch', () => {
    const bias = seasonalBias(Date.UTC(2026, 6, 15), 'florida');
    const chip = seasonalLiveopsChip({ ...bias, harvest: false, lanternWeek: false });
    expect(chip?.kind).toBe('storm');
    expect(liveopsChipText(chip!, 'ru')).toMatch(/Шторм/);
  });
});
