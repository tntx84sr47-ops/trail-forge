/**
 * G206: liveops chip priority + copy from seasonal bias.
 */
import { describe, it, expect } from 'vitest';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';

describe('G206 seasonal liveops chip', () => {
  it('prefers harvest on Moontrail harvest window', () => {
    const bias = seasonalBias(Date.UTC(2026, 8, 20), 'moontrail');
    expect(bias.harvest).toBe(true);
    const chip = seasonalLiveopsChip(bias);
    expect(chip?.kind).toBe('harvest');
    expect(liveopsChipText(chip!, 'en')).toMatch(/Harvest/);
    expect(liveopsChipText(chip!, 'ru')).toMatch(/Урожай/);
  });

  it('shows storm watch on Florida mid-summer', () => {
    const bias = seasonalBias(Date.UTC(2026, 6, 15), 'florida');
    expect(bias.stormBias).toBeGreaterThan(0);
    const chip = seasonalLiveopsChip({
      ...bias,
      harvest: false,
      lanternWeek: false,
    });
    expect(chip?.kind).toBe('storm');
  });

  it('returns null when no liveops tags are active', () => {
    const chip = seasonalLiveopsChip({
      harvest: false,
      lanternWeek: false,
      stormBias: 0,
      headline: null,
    });
    expect(chip).toBeNull();
  });

  it('orders lantern before storm when both forced', () => {
    const chip = seasonalLiveopsChip({
      harvest: false,
      lanternWeek: true,
      stormBias: 0.55,
      headline: null,
    });
    expect(chip?.kind).toBe('lantern');
  });
});
