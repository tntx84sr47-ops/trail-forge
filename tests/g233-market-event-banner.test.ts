/**
 * G233: market goods tab shows any liveops chip, including headline events.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { liveopsChipText, seasonalLiveopsChip } from '../shared/liveops/seasonal-chip.ts';

describe('G233 market event banner', () => {
  it('renders any liveops chip kind in e1 goods HTML', () => {
    const src = readFileSync('client/src/ui/e1-ui.ts', 'utf8');
    expect(src).toMatch(/const liveopsNote = liveops/);
    expect(src).toMatch(/biasSig\.headline\?\.id/);
    expect(src).toMatch(/mk-liveops \$\{liveops\.kind\}/);
  });

  it('ships event banner CSS', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/\.mk-liveops\.event/);
  });

  it('headline-only bias yields event chip copy', () => {
    const chip = seasonalLiveopsChip({
      harvest: false,
      lanternWeek: false,
      stormBias: 0,
      headline: {
        id: 'trail_festival',
        startMs: Date.UTC(2026, 0, 1),
        endMs: Date.UTC(2026, 11, 31),
        maps: ['moontrail'],
        tags: ['event'],
        titleRu: 'Фестиваль тропы',
        titleEn: 'Trail festival',
      },
    });
    expect(chip?.kind).toBe('event');
    expect(liveopsChipText(chip!, 'en')).toMatch(/Trail festival/);
  });
});
