/**
 * G231: market goods tab shows storm-watch liveops banner.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';

describe('G231 market storm banner', () => {
  it('wires storm liveops into e1 goods HTML + signature', () => {
    const src = readFileSync('client/src/ui/e1-ui.ts', 'utf8');
    expect(src).toMatch(/liveops\?\.kind === 'storm'/);
    expect(src).toMatch(/biasSig\.stormBias/);
  });

  it('ships storm banner CSS', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/\.mk-liveops\.storm/);
  });

  it('storm watch (no harvest/lantern) yields storm chip copy', () => {
    const bias = seasonalBias(Date.UTC(2026, 6, 15), 'florida');
    const chip = seasonalLiveopsChip({
      ...bias,
      harvest: false,
      lanternWeek: false,
      stormBias: Math.max(0.55, bias.stormBias),
      headline: null,
    });
    expect(chip?.kind).toBe('storm');
    expect(liveopsChipText(chip!, 'ru')).toMatch(/Шторм/);
  });
});
