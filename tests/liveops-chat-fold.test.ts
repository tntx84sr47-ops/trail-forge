// LIVEOPS S-31860ac: chat phrase + emoji rows above the log, scoped to the chat panel only.
import { describe, expect, it } from 'vitest';
import { chatFoldCss } from '../client/src/ui/chat-fold-css';

describe('S-31860ac chatFoldCss', () => {
  const css = chatFoldCss();
  it('every rule is scoped to the chat panel scroller (other social panels untouched)', () => {
    for (const line of css.split('\n')) expect(line.startsWith('#panel[data-shell="social"] .pn-scroll:has(> .chat-log)')).toBe(true);
  });
  it('phrases and emoji come before the log; the log fills the rest and scrolls', () => {
    expect(css).toMatch(/> \.phrases, [^{]*> \.emoji \{ order: 1;[^}]*flex-wrap: nowrap;[^}]*overflow-x: auto;[^}]*touch-action: pan-x/);
    expect(css).toMatch(/> \.emoji \{ order: 2; \}/);
    expect(css).toMatch(/> \.chat-log \{ order: 3; flex: 1 1 0; min-height: 48px;[^}]*overflow-y: auto/);
  });
  it('buttons keep a 44 px touch target', () => {
    expect(css).toMatch(/> button \{[^}]*min-height: 44px/);
  });
});

describe('S-6526541: a "more" fade on the chat rows', () => {
  it('fades the right edge only while marked data-more, still scoped to the chat panel', async () => {
    const { chatFoldCss: css0, MORE_FADE, CHAT_ROWS } = await import('../client/src/ui/chat-fold-css');
    const css = css0();
    expect(css).toContain(`> .phrases[data-more], #panel[data-shell="social"] .pn-scroll:has(> .chat-log) > .emoji[data-more] { -webkit-mask-image: ${MORE_FADE}; mask-image: ${MORE_FADE}; }`);
    expect(MORE_FADE).toContain('transparent');
    expect(CHAT_ROWS).toContain('> .phrases');
    expect(CHAT_ROWS).toContain('> .emoji');
  });
  it('hasMore: true only while something is left to the right', async () => {
    const { hasMore } = await import('../client/src/ui/chat-fold-css');
    expect(hasMore({ scrollWidth: 900, clientWidth: 400, scrollLeft: 0 })).toBe(true);
    expect(hasMore({ scrollWidth: 900, clientWidth: 400, scrollLeft: 500 })).toBe(false); // at the end
    expect(hasMore({ scrollWidth: 900, clientWidth: 400, scrollLeft: 499.5 })).toBe(false); // sub-pixel
    expect(hasMore({ scrollWidth: 300, clientWidth: 400, scrollLeft: 0 })).toBe(false); // fits
  });
});
