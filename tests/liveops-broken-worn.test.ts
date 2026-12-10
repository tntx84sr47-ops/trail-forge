import { describe, expect, it } from 'vitest';
import { brokenWornCss, cssWord, SLOT_SELECTORS, BROKEN_VAR, HAND_BROKEN } from '../client/src/ui/broken-worn-css';
import ru from '../client/src/i18n/ru.json';
import en from '../client/src/i18n/en.json';

describe('LIVEOPS S-fdae4b7 broken worn slot', () => {
  it('frames and tags every worn / in-hand slot kind that holds a broken icon', () => {
    const css = brokenWornCss();
    for (const s of SLOT_SELECTORS) {
      expect(css).toContain(`${s}:has(.it-ico.broken)`);
      expect(css).toContain(`${s}:has(.it-ico.broken)::after`);
    }
    expect(css).toContain(`${HAND_BROKEN}::after`); // a broken starting tool in hand
    expect(css).toContain(`content: var(${BROKEN_VAR}`);
    expect(css).toContain('pointer-events: none'); // the tag never steals the tap (tap = take off)
  });
  it('the tag word is a word in both languages, not colour only', () => {
    expect((ru as Record<string, string>)['items.broken']).toBe('Сломано');
    expect((en as Record<string, string>)['items.broken']).toBe('Broken');
  });
  it('cssWord makes a safe CSS string', () => {
    expect(cssWord('Сломано')).toBe('"Сломано"');
    expect(cssWord('a"b\\c\nd')).toBe('"a\\"b\\\\c d"');
  });
});

import { BROKEN_ICON_CSS } from '../client/src/ui/broken-worn-css.ts';
describe('S-b4f15e6: the red slash of a broken icon stays red', () => {
  it('no grayscale filter on the icon (it greyed its own ::before slash); a veil + red slash instead', () => {
    expect(BROKEN_ICON_CSS).toContain('span.it-ico.broken { filter: none; }');
    expect(BROKEN_ICON_CSS).toMatch(/span\.it-ico\.broken::before \{[^}]*#e0453a 44%, #e0453a 56%[^}]*rgba\(14,18,14,\.5\)/);
    expect(brokenWornCss()).toContain(BROKEN_ICON_CSS);
  });
});

import { BROKEN_FAMILY_VAR, familyTagCss } from '../client/src/ui/broken-worn-css.ts';
describe('S-01c8feb: a Family world says «Нужен ремонт» on the slot tag', () => {
  it('every slot tag under #hud.family reads the Family word (falls back to the normal one)', () => {
    const css = familyTagCss();
    for (const s of SLOT_SELECTORS) expect(css).toContain(`#hud.family ${s}`);
    expect(css).toContain(`content: var(${BROKEN_FAMILY_VAR}, var(${BROKEN_VAR}, "!"))`);
    expect(brokenWornCss()).toContain(css);
    // the Family rule comes after the plain one, so it wins on equal-or-higher specificity
    expect(brokenWornCss().indexOf(css)).toBeGreaterThan(brokenWornCss().indexOf(`content: var(${BROKEN_VAR}`));
  });
  it('the Family word matches WORLD\'s Stable tag (S-8e8a72d) in both languages', () => {
    expect((ru as Record<string, string>)['liveops.broken_family']).toBe('Нужен ремонт');
    expect((en as Record<string, string>)['liveops.broken_family']).toBe('Needs repair');
  });
});
