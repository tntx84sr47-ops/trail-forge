/**
 * G230: market goods tab shows lantern-week liveops banner.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';

describe('G230 market lantern banner', () => {
  it('wires lantern liveops into e1 goods HTML', () => {
    const src = readFileSync('client/src/ui/e1-ui.ts', 'utf8');
    expect(src).toMatch(/liveops\?\.kind === 'harvest' \|\| liveops\?\.kind === 'lantern'/);
    expect(src).toMatch(/biasSig\.lanternWeek/);
  });

  it('ships lantern banner CSS', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/\.mk-liveops\.lantern/);
  });

  it('lantern week (no harvest) yields lantern chip copy', () => {
    const bias = seasonalBias(Date.UTC(2026, 11, 15), 'moontrail');
    const chip = seasonalLiveopsChip({ ...bias, harvest: false, lanternWeek: true, stormBias: 0, headline: null });
    expect(chip?.kind).toBe('lantern');
    expect(liveopsChipText(chip!, 'en')).toMatch(/Lantern/);
  });
});
