/**
 * G226: market goods tab shows harvest liveops banner + crop row tint.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { seasonalBias } from '../shared/liveops/seasonal-bias.ts';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';
import { isHarvestTradeKey } from '../shared/liveops/seasonal-market.ts';

describe('G226 market harvest banner', () => {
  it('wires liveops harvest into e1 goods HTML', () => {
    const src = readFileSync('client/src/ui/e1-ui.ts', 'utf8');
    expect(src).toMatch(/seasonalLiveopsChip/);
    expect(src).toMatch(/mk-liveops \$\{liveops\.kind\}/);
    expect(src).toMatch(/liveops\?\.kind === 'harvest'/);
    expect(src).toMatch(/isHarvestTradeKey/);
    expect(src).toMatch(/data-harvest/);
    expect(src).toMatch(/seasonalBias\(Date\.now\(\),\s*s\.mapId\)\.harvest/);
  });

  it('ships harvest banner / row CSS', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/\.mk-liveops\.harvest/);
    expect(css).toMatch(/\.mk-row\.harvest/);
  });

  it('harvest window yields chip copy and food/fiber keys', () => {
    const bias = seasonalBias(Date.UTC(2026, 8, 20), 'moontrail');
    const chip = seasonalLiveopsChip(bias);
    expect(chip?.kind).toBe('harvest');
    expect(liveopsChipText(chip!, 'en')).toMatch(/Harvest/);
    expect(isHarvestTradeKey('food')).toBe(true);
    expect(isHarvestTradeKey('fiber')).toBe(true);
    expect(isHarvestTradeKey('wood')).toBe(false);
  });
});
