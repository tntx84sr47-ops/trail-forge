import { describe, expect, it } from 'vitest';
import { FAMILY_WORD_VAR, FIX_HINT_KEY, fixChipText, fixRepairKey, horseBrokenCss, localeOfWord, showFixHint, slotTagWord } from '../client/src/ui/horse-broken';

/** WORLD S-751d910: the Stable's broken slot gets a «🔧 Починить» chip that takes the piece off and opens repair on its uid. */
describe('WORLD S-751d910 repair chip on the broken horse slot', () => {
  it('speaks RU and EN only, following the word the Stable passes', () => {
    expect(localeOfWord('Сломано')).toBe('ru');
    expect(localeOfWord('Broken')).toBe('en');
    expect(fixChipText('ru')).toBe('🔧 Починить');
    expect(fixChipText('en')).toBe('🔧 Repair');
  });
  it('opens repair by uid; no uid (old save) means no chip', () => {
    expect(fixRepairKey('h12')).toBe('u:h12');
    expect(fixRepairKey(undefined)).toBeNull();
    expect(fixRepairKey('')).toBeNull();
  });
  it('has a big enough red chip in the Stable css', () => {
    const css = horseBrokenCss();
    expect(css).toContain('#tf-horse-stable .st-slot .st-fix');
    expect(css).toMatch(/st-fix[^}]*min-height: 28px/);
  });
});

/** WORLD S-2832a01: a gentle 👇 over the chip in Family mode, until the first tap on this device. */
describe('WORLD S-2832a01 Family hint on the repair chip', () => {
  it('shows only in Family mode and only before the first tap', () => {
    expect(showFixHint(true, false)).toBe(true);
    expect(showFixHint(true, true)).toBe(false);
    expect(showFixHint(false, false)).toBe(false);
    expect(FIX_HINT_KEY).toBe('tf.horseFixHintDone');
  });
  it('bounces gently and stands still for reduced motion', () => {
    const css = horseBrokenCss();
    expect(css).toContain('.st-fix-hint::before');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*st-fix-hint::before \{ animation: none/);
  });
});

/** WORLD S-8e8a72d: Family mode says «Нужен ремонт» / "Needs repair" on the Stable's slot tag instead of «Сломано». */
describe('WORLD S-8e8a72d softer Family word on the slot tag', () => {
  it('Family gets the soft word in RU and EN; other modes keep the shared word', () => {
    expect(slotTagWord(true, 'ru')).toBe('Нужен ремонт');
    expect(slotTagWord(true, 'en')).toBe('Needs repair');
    expect(slotTagWord(false, 'ru')).toBeNull();
    expect(slotTagWord(false, 'en')).toBeNull();
  });
  it('the tag reads the Family variable first, then the shared broken word', () => {
    expect(horseBrokenCss()).toContain(`content: var(${FAMILY_WORD_VAR}, var(`);
  });
});
