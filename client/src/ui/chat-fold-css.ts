/**
 * LIVEOPS S-31860ac (pure): the chat panel (social shell) at 956x440. Its scroller (.pn-scroll) is a flex column;
 * the order was header, tabs, nickname, log, phrases (2 rows), emoji (2 rows), so the phrase row sat at the fold
 * (a real tap hit the panel, not the button) and the emoji row was cut off completely.
 * Now: the phrases and the emoji are one row each, scrolled sideways, right under the nickname; the log takes the rest
 * of the height and scrolls. Markup (hud.ts) is untouched: CSS `order` only, scoped to the chat panel.
 */
export const CHAT_FOLD_CSS_ID = 'tf-chat-fold-css';

const P = '#panel[data-shell="social"] .pn-scroll:has(> .chat-log)';

export function chatFoldCss(): string {
  return [
    `${P} > .phrases, ${P} > .emoji { order: 1; flex: 0 0 auto; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; touch-action: pan-x; scrollbar-width: none; margin: 4px 0; }`,
    `${P} > .emoji { order: 2; }`,
    `${P} > .phrases::-webkit-scrollbar, ${P} > .emoji::-webkit-scrollbar { display: none; }`,
    `${P} > .phrases > button, ${P} > .emoji > button { flex: 0 0 auto; white-space: nowrap; min-height: 44px; }`,
    `${P} > .chat-log { order: 3; flex: 1 1 0; min-height: 48px; max-height: none; overflow-y: auto; }`,
    // S-6526541: while a row has more to the right, its right edge fades out (kids see it scrolls); at the end it is sharp.
    `${P} > .phrases[data-more], ${P} > .emoji[data-more] { -webkit-mask-image: ${MORE_FADE}; mask-image: ${MORE_FADE}; }`,
  ].join('\n');
}

/** S-6526541: the fade over the last 28 px of a row that scrolls on. */
export const MORE_FADE = 'linear-gradient(to right, #000 calc(100% - 28px), transparent)';
/** The rows that scroll sideways in the chat panel. */
export const CHAT_ROWS = `${P} > .phrases, ${P} > .emoji`;
/** More to scroll to the right? (1 px slack for sub-pixel widths.) */
export function hasMore(el: { scrollWidth: number; clientWidth: number; scrollLeft: number }): boolean {
  return el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
}
