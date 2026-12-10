/**
 * LIVEOPS S-fdae4b7: a worn (or in-hand) piece that is broken must be obvious on its slot.
 * Before: the icon was only slightly grey at 32 px and no word said "broken" — a child could not tell why the bag holds less.
 * Now every Worn / in-hand slot whose icon is `.it-ico.broken` (items-art.ts marks it, dur <= 0) gets a red frame and a red
 * «Сломано» / "Broken" tag: a word, not colour only. Pure CSS over the existing markup (`:has`), so the hot hud.ts and the
 * ITEMS files stay untouched; the word comes from i18n `items.broken` and follows the language switch (<html lang>).
 *  This file is pure (no i18n / DOM at import) so root tests can load it; broken-worn.ts installs it.
 */
export const BROKEN_WORN_CSS_ID = 'tf-broken-worn-css';
export const BROKEN_VAR = '--tf-broken-word';
/** S-01c8feb: the softer Family word («Нужен ремонт» / "Needs repair", the same as WORLD's Stable tag S-8e8a72d). */
export const BROKEN_FAMILY_VAR = '--tf-broken-family-word';

/* The tag sits centred ON the top frame line: both top corners stay free for the lock (left) and the green «▲ better» badge (right). */

/** Slots that show what is worn or held: Worn tab clothing, the clothing strip, the hands / ammo cells. */
export const SLOT_SELECTORS = ['.gear-slot', '.tf-gear-slot', '.ld-cell'] as const;

/** A hand cell whose tool is broken (loadout-ui durCls 'bad': a starting tool keeps its wear outside the icon). */
export const HAND_BROKEN = '.ld-cell.bad';

/** Every selector of a slot that holds a broken piece. */
export function brokenSlotSelectors(): string[] {
  return [...SLOT_SELECTORS.map((s) => `${s}:has(.it-ico.broken)`), HAND_BROKEN];
}

export function brokenWornCss(): string {
  const on = brokenSlotSelectors().join(',\n');
  const tag = brokenSlotSelectors().map((s) => `${s}::after`).join(',\n');
  return `
${on} { position: relative; border-color: #e0453a !important; box-shadow: 0 0 0 1px #e0453a, 0 0 8px rgba(224,69,58,.45) !important; }
${tag} { content: var(${BROKEN_VAR}, "!"); position: absolute; top: -7px; left: 50%; transform: translateX(-50%); z-index: 2; pointer-events: none;
  padding: 1px 5px; border-radius: 6px; background: #e0453a; color: #fff; font: 700 9px/1.25 Outfit, sans-serif;
  letter-spacing: .2px; max-width: calc(100% - 40px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${familyTagCss()}
${BROKEN_ICON_CSS}`;
}

/**
 * S-b4f15e6: items-art.ts draws a red slash (::before) over a broken item's icon, but its `filter: grayscale(.85)` on the
 * icon greys the element's pseudo-elements too, so the slash came out dull grey and was lost at 32 px (Worn tab).
 * Here: no filter; the icon is dimmed by a dark veil under the slash instead, and the slash stays #e0453a.
 * (`span.` wins over items-art's `.it-ico.broken` whatever the order the two style tags load in.)
 */
export const BROKEN_ICON_CSS = `span.it-ico.broken { filter: none; }
span.it-ico.broken::before { z-index: 1; pointer-events: none;
  background: linear-gradient(135deg, transparent 44%, #e0453a 44%, #e0453a 56%, transparent 56%), rgba(14,18,14,.5) !important; }
`;

/** CSS string literal of a word: quotes and backslashes escaped, no line breaks. */
export function cssWord(word: string): string {
  return `"${word.replace(/[\\"]/g, (c) => '\\' + c).replace(/[\r\n]+/g, ' ')}"`;
}


/** S-01c8feb: in a Family world (`#hud.family`) the Worn / in-hand slot tag says the softer word; Classic / Hardcore keep «Сломано». */
export function familyTagCss(): string {
  const tag = brokenSlotSelectors().map((s) => `#hud.family ${s}::after`).join(',\n');
  // the longer word: left-aligned and tighter, so it fits beside the corner ▲ badge instead of «Нужен рем…»
  return `${tag} { content: var(${BROKEN_FAMILY_VAR}, var(${BROKEN_VAR}, "!")); left: 3px; transform: none;
  padding: 1px 3px; letter-spacing: 0; max-width: calc(100% - 26px); }`;
}
