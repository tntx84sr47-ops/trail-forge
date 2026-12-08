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
