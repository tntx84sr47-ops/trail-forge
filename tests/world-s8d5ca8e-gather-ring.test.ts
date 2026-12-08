import { describe, expect, it } from 'vitest';
import { brokenRingText, gatherRingCss } from '../client/src/ui/gather-ring-broken';

/** WORLD S-8d5ca8e: the gather ring over the node turns grey with a 🔧 while the tool in hand is broken. */
describe('WORLD S-8d5ca8e broken-tool gather ring', () => {
  it('shows 🔧; outside Family the word under the ring says Broken, in Family «hold» stays (hands still gather)', () => {
    expect(brokenRingText(false, 'Сломано')).toEqual({ icon: '🔧', hold: 'Сломано' });
    expect(brokenRingText(true, 'Broken')).toEqual({ icon: '🔧', hold: null });
  });
  it('greys the ring stroke via a class on the rebuilt parts, not on the shared prompt', () => {
    const css = gatherRingCss();
    expect(css).toContain('.wp-ring.wp-broken circle');
    expect(css).not.toContain('[data-broken]');
  });
});

describe('WORLD S-4339a01 the gather ring steps out from under a top card', () => {
  it('moves the prompt just below the card when they overlap, not at all otherwise', async () => {
    const { overlapShift } = await import('../client/src/ui/gather-ring-broken');
    const card = { top: 60, bottom: 120, left: 300, right: 660 };
    expect(overlapShift({ top: 90, bottom: 150, left: 450, right: 500 }, card)).toBe(36); // 120 + 6 − 90
    expect(overlapShift({ top: 130, bottom: 190, left: 450, right: 500 }, card)).toBe(0); // already below
    expect(overlapShift({ top: 90, bottom: 150, left: 700, right: 750 }, card)).toBe(0); // beside it
  });
});
