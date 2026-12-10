import { describe, expect, it } from 'vitest';
import { fixChipText, fixRepairKey, horseBrokenCss, localeOfWord } from '../client/src/ui/horse-broken';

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
