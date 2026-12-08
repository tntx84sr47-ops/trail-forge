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
