import { describe, expect, it } from 'vitest';
import { alertWord } from '../client/src/ui/horse-broken';

/** WORLD S-184f542: the mount-bar horse alert tells screen readers the soft Family word, like the Stable and Worn tags. */
describe('WORLD S-184f542 Family word for the mount-bar alert', () => {
  it('Family: soft word in the language of the passed word', () => {
    expect(alertWord(true, 'Сломано')).toBe('Нужен ремонт');
    expect(alertWord(true, 'Broken')).toBe('Needs repair');
  });
  it('other modes keep the passed word', () => {
    expect(alertWord(false, 'Сломано')).toBe('Сломано');
    expect(alertWord(false, 'Broken')).toBe('Broken');
  });
});
