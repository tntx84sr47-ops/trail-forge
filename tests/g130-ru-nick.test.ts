import { describe, it, expect } from 'vitest';
import { defaultNickname, localizeNickname, listNicknames } from '../shared/chat.ts';

describe('G130 RU default nick', () => {
  it('defaults follow the catalog head', () => {
    expect(defaultNickname('en')).toBe('Trailhand');
    expect(defaultNickname('ru')).toBe('Следопыт');
    expect(listNicknames('ru')[0]).toBe('Следопыт');
  });

  it('maps catalog nicks by index across locales', () => {
    expect(localizeNickname('Trailhand', 'ru')).toBe('Следопыт');
    expect(localizeNickname('Следопыт', 'en')).toBe('Trailhand');
    expect(localizeNickname('Bagel', 'ru')).toBe('Бублик');
    expect(localizeNickname('Бублик', 'en')).toBe('Bagel');
  });

  it('keeps free names and already-local catalog nicks', () => {
    expect(localizeNickname('Следопыт', 'ru')).toBe('Следопыт');
    expect(localizeNickname('Trailhand', 'en')).toBe('Trailhand');
    expect(localizeNickname('Виктор', 'ru')).toBe('Виктор');
    expect(localizeNickname('Viktor', 'en')).toBe('Viktor');
  });
});
